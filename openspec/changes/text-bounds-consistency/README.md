# text-bounds-consistency

Fix the related B-101, B-102 and B-103 text truncation/sanitization defects as
one behavior-changing correctness slice with the shared `src/text.ts` helpers:
email feature/scenario/report-name caps use `truncateCodePoints` at 200 code
points (199 plus `…` when longer); rejected locale tags use
`sanitizeSingleLineText` (ANSI/OSC, C0/C1/DEL controls, bidi marks, line breaks
and Unicode line/paragraph separators removed or collapsed) plus a 40-code-point
cap without an ellipsis; and the triage first-failure excerpt (120 code points)
and shared `excerpt` (40 code points) use `truncateCodePoints` with the existing
ellipsis behavior. Exact-cap values stay unchanged, no truncation splits a
surrogate pair, and code-point semantics (not grapheme clusters) are documented
in the specs and docs. Default ASCII outputs, report/email characterization
pins, report parity SHA, declarations and counts stay unchanged; only measured
`dist/cli.js`/`dist/index.js` parity bundle pins, docs/backlog rows, the
approved `parity.json` re-record and new/extended boundary tests change. No new
dependency, option, flag, catalog key or schema. Commit only after the final
full gate is green; this change does not choose a version or touch archive,
tag, stage or publish.
