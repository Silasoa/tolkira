# Review Evidence — `ci-browser-matrix`

Change: `ci-browser-matrix` (GitHub issue #46).

Review round: blind standard review set over the approved spec and the
implementation diff. Inputs: `openspec/changes/ci-browser-matrix/{proposal.md,
design.md,tasks.md,specs/release/spec.md,specs/test-infrastructure/spec.md}` and
diff `0883aae..3a63591`. Findings were fixed by a separate fixer worker in
commit `f9230f0` (re-reviewed against the fixer diff).

## SCR — Spec-Compliance

Initial verdict: **FAIL**, 3 blockers:

1. `changes` job env values were not pinned to their exact event expressions
   (`EVENT_NAME`, `PR_BASE_SHA`, `PUSH_BEFORE_SHA`, `HEAD_SHA`).
2. `e2e` and `e2e-macos` runners and Node 22 were not pinned (`ubuntu-latest`,
   `macos-latest`, `node-version: 22`).
3. The docs-only condition was not pinned to the browser jobs only with
   `hygiene`, `check`, `check-windows`, `package` and `workflows` ungated, and
   the `check` Node matrix `[22, 24, 26]` was not pinned.

Fixer `f9230f0` added these assertions to
`test/tooling/workflow-config.test.ts` without weakening any existing or Red
assertion. Re-review verdict: **PASS** — 64/64 targeted tests passed; no
assertion was weakened, skipped or deleted.

Non-blocking observations:

- The AGENTS browser-gate guard no-frozen-totals assertion was added by the
  fixer (closes a test gap).
- `test/tooling/release-workflow.test.ts` sits at 800 lines, exactly on the
  soft advisory (hard limit 1,200 respected).
- Playwright project exact counts are not unit-pinned; intentional because
  collected totals and spec-file counts stay change-time evidence only and are
  not frozen in maintained docs or guards.

## CR — Code Review

Independent second reviewer (separate from the authoring implementer; recorded
model-agnostically). Verdict: **PASS**, no blockers.

Non-blocking notes (disposition: accepted, fail-safe by design):

- Symlinked invocation path of `scripts/change-scope.mjs`: the direct-run guard
  would not execute `main()` (prints nothing, exits 0), but the workflow
  condition `needs.changes.outputs.docs_only != 'true'` still runs the browser
  jobs when the output is empty, so the fail-safe holds.
- Non-ASCII/control filenames are C-quoted by `git diff --name-only` (no `-z`);
  quoted paths do not match `.md` or `openspec/`, so the classifier
  conservatively returns `false` and runs browsers.
- CLI and documentation assertions were folded into the existing
  workflow-contract `it` title because of the 26-`it` pin (no new `it` block).

## DAR — Documentation & Agent-Readability

Initial verdict: **FAIL**, 2 blockers:

1. `docs/PDF.md` CI example still carried the stale `full browsers` wording
   (pre-fix lines 268-270).
2. `docs/ARCHITECTURE.md` Testing section froze `43 spec files, 870 runs across
   chromium, firefox and webkit` (pre-fix line 1203).

Fixer `f9230f0` corrected the `docs/PDF.md` browser-install wording (per-job
engine installs in `ci.yml`, full three-engine release gates) and removed the
frozen counts from `docs/ARCHITECTURE.md`. Re-review verdict: **PASS** — 17
files / 151 tests passed.

Non-blocking fixes included in `f9230f0`:

- `docs/ARCHITECTURE.md` release-gate attribution now points to
  `test/tooling/release-workflow.test.ts`.
- `gate-evidence.md` sections were reordered/renumbered, and historical task
  3.3 wording was corrected.

## STR — Structure/Test-Health

Verdict: **PASS**, no blockers.

Non-blocking notes (disposition: accepted with reasons; no deferred work):

- Assertions were compacted into the existing workflow-contract `it` block due
  to the 26-`it` pin; named helpers may be extracted later if it grows further.
- Some raw-string/YAML guards (`needs: [check, changes]`, single-quoted
  `gatedIf`, `not.toMatch(/chromium|firefox/)` comment risk) pin contract text
  deliberately and must be updated with future workflow edits.
- Subsumed redundant assertions were left in place (harmless).
- Size headroom: `test/tooling/workflow-config.test.ts` is 826 lines (above the
  800-line soft advisory, hard limit 1,200 respected);
  `test/tooling/release-workflow.test.ts` is at 800 (soft advisory); sibling
  change #45 may cross the soft line later.
- Runner/Node pins were the SCR blocker and are now fixed.
- Evidence navigation was fixed.

## Trigger assessment

- No report, UI or i18n change: CMP, UXR and ILA are not triggered.
- Release-only MKT is not applicable (no version, package, release-workflow or
  positioning change).
- No dependency or input-adapter change: SEC is limited to the workflow static
  security checks already covered by tasks 3.2/3.3 and recorded in
  `gate-evidence.md` sections 5 and 9.

## Disposition summary

All blockers from the initial SCR and DAR reviews were fixed by a separate fixer
worker (`f9230f0`) and re-reviewed **PASS**. The non-blocking notes above are
accepted constraints/trade-offs, not deferred or rejected work items, so no new
`docs/BACKLOG.md` entries were opened.
