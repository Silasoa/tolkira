# S20 pre-release audit evidence — 0.9.0

Read-only audit run on 2026-12-23 between 20:52Z and 21:04Z. No tracked files,
repository settings, alerts, tags, stages or releases were modified.

- Audit start HEAD: `881a3fa728fdaf5f555f308f621a5ddcb26e569d`.
- Final audit HEAD: `55fe7fd0be1d0ccddcf32f04b5fbaccb89835c03`; `origin/main` at
  `0164f685f29ace62366dd92587a6f375dcc46d74`. Three commits landed during the
  audit (the #87 test-helper fix plus two docs commits); the new range was
  scanned separately and found clean. Working tree clean at final HEAD.
- Privacy: no secret values, private key material, private email addresses or
  local profile paths are recorded here. Temporary extraction/scan files lived
  under `%TEMP%` only; no `tolkira-0.9.0.tgz` was created in the repository.

## 1. Commit identities — PASS

- 4 distinct author identities and 3 distinct committer identities across all
  refs.
- Categories: maintainer identity with the expected GitHub noreply address (two
  display names: `Silasoa` and the maintainer's full name), project placeholder
  identity `Tolkira <tolkira@local>`, Dependabot bot identity, and GitHub
  web-flow committer `GitHub <noreply@github.com>`.
- No private email address appears in author or committer metadata.

## 2. Secret scan (tracked tree, full history, hygiene) — PASS

- `npm run hygiene` at final HEAD: `hygiene: ok`, checked 1178 tracked files and
  927 commits (first run on the starting HEAD: 924 commits, `hygiene: ok`).
- Tracked tree scan: 0 GitHub/npm token pattern hits; 0 private key headers
  (RSA/OpenSSH/EC/DSA/PGP/plain private key blocks); 0 tracked `.env`, `.pem`,
  `.key`, `.p12`, `.pfx` or `id_rsa` files.
- Full history scan: 12,097 unique blobs scanned (plus 15 objects in the
  commits added during the audit): 0 token-pattern hits, 0 private-key-header
  hits; no sensitive-named file was ever added in history.
- Email-domain hits are benign only:
  - Placeholder/doc/fixture domains: `example.com` (13 tracked files),
    `ci.example.com` (test/summary-details.test.ts), `evil.example`
    (test/parity-metadata.test.ts), `x.feature` (fixture-like scenario text in
    docs/tests).
  - Test fixture URL user-info placeholder in
    `test/summary-details.test.ts` (benign test data, not a credential).
  - `git@github.com` SSH placeholder in fixtures/design docs and GitHub noreply
    addresses in `AGENTS.md` (bot address) — no personal addresses.
- Not a finding: `research-internal/` is ignored by `.gitignore:37` and has 0
  tracked files.

## 3. Secret scanning alerts and push protection — PASS

- `gh api repos/Silasoa/tolkira/secret-scanning/alerts` at 20:52Z: total 0,
  states: open 0 / resolved 0 (empty list `[]`).
- Security settings read-back: secret scanning enabled, secret scanning push
  protection enabled, secret scanning non-provider patterns disabled, validity
  checks disabled, Dependabot security updates enabled.

## 4. GitHub secrets (names only) — PASS

- Repository secrets (`gh secret list`): exactly one name, `NPM_TOKEN` (updated
  2026-11-04T15:40:09Z). No unexpected names.
- Environment `release` exists with `required_reviewers` and `branch_policy`
  (custom branch policies) protection; its environment secrets list is empty
  (`total_count: 0`). The release workflow's `publish` job uses
  `environment: release` and reads `secrets.NPM_TOKEN`, which resolves to the
  repository-level secret. Consistent with the single-maintainer design; no
  action required.

## 5. npm maintainers — PASS

- `npm view tolkira maintainers`: maintainer name `tolkira-devs`; address is the
  expected project address, not a private one. Email omitted from this evidence.

## 6. Screenshot and release-note hygiene — PASS

- 28 tracked PNG images total (27 under `docs/comparison/`, 1 under
  `test/fixtures/`), 2,958,873 bytes total; all are valid PNGs; largest is
  `docs/comparison/new-shell-group-expanded.png` (415,839 B, 1440x6113).
- PNG metadata scan: 0 text chunks (`tEXt`/`iTXt`/`zTXt`) across all 28 images.
- Visual sample reviewed: `docs/comparison/overview.png`,
  `docs/comparison/tolkira-report.png`, `docs/comparison/new-shell-dark.png`,
  `docs/comparison/new-shell-screenshot-expanded.png`,
  `docs/comparison/old-screenshot-expanded.png`,
  `test/fixtures/behave/features/attachments/sample.png` (32x16 fixture), and
  the gitignored local `docs/ui-loop/prod-light-fold.png`. None show browser
  chrome, OS chrome, user names, local paths or real credentials; fixtures use
  the synthetic "Seed-Test · Login" image. `docs/ui-loop/` is ignored via
  `.gitignore:35` and untracked, so it is not part of the committed tree.
- `docs/CHANGELOG.md` `[0.9.0] - 2026-12-23` structure verified: intro
  (pre-1.0/schema note), `### Breaking` with migration note (lines 14–31),
  `### Added`, `### Changed`, `### Fixed`, `### Security`, and the
  **Migration notes (0.8.0 -> 0.9.0)** block (lines 403–460).

### Recommended short GitHub Release body (122 words)

```markdown
Tolkira 0.9.0 is a pre-1.0 minor release focused on CI control, baseline review and privacy hardening.

## Highlights

- **CI gates and richer summaries** — `--fail-on` exits with code 3 when selected statuses match; `--details` adds sanitized environment, retry/flaky and source-location data; `--index` writes a Markdown artifact index.
- **Baseline review filters** — `--baseline` adds named new-failure and fixed lists in HTML and Markdown, plus a report change filter.
- **PDF and email controls** — PDF paper format, header and page numbers; email failure limits and error snippets.
- **Privacy and reporting shell** — display URIs now canonicalize then redact, closing encoded and control-obfuscated path leaks; affected baselines should be regenerated with 0.9.0 (see migration notes).

Full details and migration notes: https://github.com/Silasoa/tolkira/blob/main/docs/CHANGELOG.md
```

Intended for the manual GitHub Release draft after explicit 0.9.0 approval.

## 7. CodeQL / Scorecard alert snapshot — PASS (read-only; no dismissals)

- Earliest snapshot 2026-12-23T20:52Z: 25 open alerts = CodeQL 15 (including
  high-severity #87 `js/incomplete-multi-character-sanitization` on
  `test/pdf-header-s18.test.ts`) + Scorecard 10.
- Final snapshot 2026-12-23T21:02:26Z at HEAD `55fe7fd`: 24 open alerts =
  CodeQL 14 + Scorecard 10. Alert #87 state is now `fixed` after the test-helper
  fix landed and was pushed.
- Open CodeQL (14): stale disabled-default-setup #3 and #6
  (`js/bad-tag-filter`, high; `src/render/chunks.ts` and
  `test/baseline-s4-helpers.ts`) plus 12 golden-fixture alerts on
  `test/fixtures/render-golden/minimal.html` and
  `attachments-presentation.html` (#88–#91, #93, #94, #96–#101;
  `js/use-before-declaration` x4, `js/useless-assignment-to-local` x6,
  `js/automatic-semicolon-insertion` x2; no security severity).
- Open Scorecard (10): #37 BranchProtectionID (high), #38–#40 and #41–#43
  PinnedDependenciesID (medium, `ci.yml`/`release.yml`), #45 MaintainedID
  (high), #46 CodeReviewID (high), #47 CIIBestPracticesID (low).
- CodeQL default setup read-back: `state: not-configured`. No alert was
  dismissed, reopened or otherwise changed by this audit.

## 8. npm package hygiene — PASS

- `package.json` `files`: explicit allowlist only (`dist`, `README.md`,
  `llms.txt`, `DESIGN.md`, `LICENSE`, `THIRD-PARTY-NOTICES.md`, `SECURITY.md`,
  `GLOSSARY.md`, selected `docs/` files); no `research-internal/`, `.tmp/`,
  `openspec/changes/`, `*.tgz` or key/env paths.
- `npm pack --dry-run --json` in a `%TEMP%` `git archive HEAD` export: 19 entries
  (154,480 B) with `dist` not built in the archive; forbidden-path check 0 hits.
- `test/fixtures/build/parity.json` `tarballEntries`: 100 entries; forbidden-path
  check 0 hits (matches the recorded built 0.9.0 tarball: 100 entries,
  878,807 B).
- `research-internal/` verified gitignored (`.gitignore:37`) and untracked (0
  tracked files). No tarball was written into the repository.

## Action items

- No blocking audit findings: identities, secret scans, secret-scanning alerts,
  secret names, maintainer, screenshots, release notes and package hygiene all
  PASS.
- Superseded (2026-12-23, later user-approved dispositions): the alert state
  below was accurate at snapshot `2026-12-23T21:02:26Z` only. After this audit,
  the user explicitly approved the remaining dispositions and they were
  executed on 2026-12-23: the 12 golden-fixture alerts (#88–#91, #93, #94,
  #96–#101) dismissed as `used in tests` and stale disabled-default-setup
  instances #3/#6 dismissed as `false positive` (fixed in advanced CodeQL
  analysis), each read back individually (`state: dismissed` with the expected
  `dismissed_reason`). A fresh `state=open` query then returned **0 CodeQL open
  and 10 Scorecard open (10 total)**; see `SECURITY.md`, `docs/BACKLOG.md` and
  commit `726faed` (`docs(s20): record approved CodeQL alert dispositions`).
  For the 10 remaining Scorecard per-finding reasons, see `SECURITY.md`
  (updated in S28).
- Historical audit snapshot bullet (2026-12-23T21:02:26Z, preserved unchanged):
  Open CodeQL golden-fixture alerts #88–#91, #93, #94, #96–#101 (12) await the
  user's explicit disposition decision; stale #3/#6 and the 10 Scorecard alerts
  remain open and were not dismissed. Snapshot is as of 2026-12-23T21:02:26Z;
  re-check after any further CodeQL/Scorecard runs.
- HEAD advanced during the audit from `881a3fa` to `55fe7fd` (with
  `origin/main` at `0164f68`). Confirm the final pre-tag commit and re-run the
  gate/hygiene after all S20 bookkeeping commits before tagging or staging.
- Record the recommended 122-word GitHub Release body in the S20 bookkeeping
  for manual use after explicit 0.9.0 approval. Release environment currently
  has 0 environment secrets; `NPM_TOKEN` is repository-level only.
