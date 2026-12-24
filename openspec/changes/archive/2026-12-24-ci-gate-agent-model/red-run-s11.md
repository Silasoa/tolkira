# TDD-Red record — S11 OpenSSF Scorecard workflow

Date: 2026-12-22
Scope: task 11.1 of `ci-gate-agent-model` (meta-issue #38).
No production code, docs, config, generated artifact or existing test
assertion was changed. `.github/workflows/scorecard.yml` was not created in
this Red slice.

Test-side files changed:

- `test/workflow-config.test.ts` — new `OpenSSF Scorecard workflow` suite (24
  tests) covering triggers, permissions, job/step restrictions, approved
  actions and exact pins/version comments, checkout credentials,
  `scorecard-action` inputs and `upload-sarif` wiring, `fail_on_publish_error`
  decision table, timeout/concurrency, secrets, default-branch guard,
  `cache-mode` absence, documentation and mutation edge cases with
  `file:line: [rule] detail` messages.
- `test/workflow-config-helpers.ts` — read-only accessors only: top-level
  `workflowKeys(workflow)` and AST-extracted `keys`, `if`, `runsOn` on
  `WorkflowJob` plus `if`, `run` on `StepInfo`; scanner policy logic unchanged.

## Command and result

Targeted Red run on Windows host after formatting:

```text
npx vitest run test/workflow-config.test.ts --reporter=json --outputFile=.tmp/s11-red.json
```

Result: 1 file (14 suites), 111 tests: **24 failed**, 87 passed, 0 skipped.
All 87 pre-existing tests pass, including the CodeQL, release and shared
workflow scanner contracts. Every new Scorecard test fails for the same
missing workflow:

```text
Error: Missing required workflow .github/workflows/scorecard.yml
  at requireWorkflow (test/workflow-config.test.ts:54:11)
  at scorecardWorkflow (test/workflow-config.test.ts:3190:12)
```

## Failing tests (expected vs actual)

Expected: `.github/workflows/scorecard.yml` exists and satisfies the contract.
Actual: `requireWorkflow('scorecard.yml')` throws because the file is absent.

- `exists, is scanned with every workflow and keeps existing workflows clean`
- `declares only push to main and workflow_dispatch triggers with no schedule or pull requests`
- `rejects forbidden trigger mutations with file and line context`
- `documents the experimental workflow_dispatch limitation without a weekly cron`
- `keeps top-level permissions at contents read only with no top-level env, defaults, containers or cache-mode`
- `rejects top-level write permissions and forbidden top-level keys with file and line context`
- `declares one Ubuntu-hosted job with no job env, defaults, containers, services or run steps`
- `rejects job env, defaults, containers, services, runner drift and run steps with file and line context`
- `adds the default-branch job guard and rejects a missing or altered guard`
- `grants the analysis job exactly contents read, security-events write and id-token write`
- `rejects job permission drift with file and line context`
- `grants id-token write only to the Scorecard job and leaves the release publish scope unchanged`
- `rejects id-token or security-events writes on another job and a second Scorecard job`
- `uses only the three approved pinned actions with exact SHAs and version comments`
- `rejects unpinned actions, version comment drift and unapproved actions with file and line context`
- `checks out with persisted credentials disabled`
- `publishes SARIF with the required scorecard-action inputs`
- `rejects missing or wrong scorecard-action inputs with file and line context`
- `uploads results.sarif after the Scorecard step with sarif_file wiring`
- `rejects missing or mismatched upload-sarif wiring with file and line context`
- `handles fail_on_publish_error without letting publish errors fail CI or losing SARIF`
- `sets a positive timeout and concurrency`
- `rejects missing timeout and concurrency with file and line context`
- `contains no secrets, NPM_TOKEN or pull_request_target`

Other checks on this Red tree: `npm run typecheck`, `npm run lint` and
`npx oxfmt --check` on the edited files are clean; `npm run hygiene` was run
before commit.

## Evidence basis

All pinned values come from `openspec/changes/ci-gate-agent-model/s11-upstream-evidence.md`
(retrieved 2026-12-22 from official upstream docs/action metadata/metadata
sources; no guessed pins):

- triggers: `push` to `main` + `workflow_dispatch` only (experimental
  upstream; no `schedule`, keeping B-073); default-branch job guard from the
  official example is required by the tests;
- top-level `permissions: contents: read` only, no top-level/job
  `env`/`defaults`/`container(s)`/`services`; single Ubuntu-hosted job;
  job permissions exactly `contents: read`, `security-events: write`,
  `id-token: write` (`actions: read` omitted for a public repository); only
  the Scorecard job has `id-token: write`; no secrets/`NPM_TOKEN`/
  `pull_request_target`; no `run:` steps; timeout and concurrency present;
- approved action allowlist and exact pins/comments:
  `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`
  (`persist-credentials: false`),
  `ossf/scorecard-action@23f22cd43608bae7a1f1fa2603d7314dee9538a5 # v2.6.0`
  (`results_file: results.sarif`, `results_format: sarif`,
  `publish_results: true`),
  `github/codeql-action/upload-sarif@536ab0cf61cdc964bbc218ac93b5274e7c297b2c # v4.39.7`
  (`sarif_file: results.sarif`, upload after Scorecard);
- `fail_on_publish_error` decision table: absent/false is non-fatal and
  `true` requires `if: always()` on upload (results written before publish);
  invalid values rejected; `internal_*` testing inputs rejected;
- `cache-mode` omitted (actionlint 1.7.12 rejects it; not required upstream);
- `workflow_dispatch` documented as upstream-experimental in the workflow
  comment or SECURITY/CONTRIBUTING/ARCHITECTURE docs, without adding a weekly
  cron.

## Intentional existing pin updates for 11.2

The Red commit leaves existing tests untouched; adding the workflow requires
two existing workflow-list pins in `test/workflow-config.test.ts` to add
`'scorecard.yml'` (not weaken any assertion):

- `workflow contract across all workflow files > scans every YAML workflow under .github/workflows`
  (currently `['ci.yml', 'codeql.yml', 'release.yml']`).
- `workflow contract scanner > accepts canonical repository workflows and compliant fixtures without violations`
  (same list).

Validation note: a throwaway candidate workflow matching the contract was
used only to sanity-check the new tests, then removed; no workflow or docs
change is part of this Red commit and no final PASS is claimed.
