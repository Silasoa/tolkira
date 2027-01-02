# 0.11.1 release preparation evidence

Date: 2027-01-02. Branch `main`; base `HEAD` `29a283d` (fresh Technical
Writer commit on top of `b751e94`) plus this local release-preparation commit.
At preparation time all work was local; nothing was pushed, tagged, staged or
published. **Update 2027-01-02:** the preparation commits through `21c6174`
were pushed by the coordinator; `main` = `origin/main` at
`21c6174f31ee55badb2f4f527a50302be1d39a5b`. No tag, GitHub Release, npm
stage/publish or issue closure was performed. Coordinator actions remain:
independent release-doc review, CI green on the pushed preparation, and
explicit per-version user approval for 0.11.1; the full host matrix ran on the
final candidate tarball (see Host matrix prerequisite).

## Version, changelog and build parity

- Version bump to `0.11.1`: `package.json`, both root and `packages[""]`
  versions in `package-lock.json`, `src/version.ts`, the `README.md` current
  release line (`v0.11.1`), and the `docs/AGENT-INTERFACE.md` capabilities and
  manifest examples. No dependency version changed.
- `docs/CHANGELOG.md`: the writer's `## [0.11.1] - 2027-01-02` section stays
  unchanged; footer definitions now add `[0.11.1]` (`v0.11.0...v0.11.1`) and
  set `[Unreleased]` to `v0.11.1...HEAD`. `docs/ARCHITECTURE.md` and `DESIGN.md`
  record the 0.11.0 slices, the 0.11.1 bundle state and the 0.11.1 version-bump
  re-pin. `SECURITY.md` current Scorecard wording moves to 0.11.1; historical
  0.11.0 post-release statements stay unchanged.
- Tarball housekeeping baseline: `scripts/release-housekeeping.mjs`
  (`DEFAULT_BASELINE_BYTES`), `AGENTS.md` and `CONTRIBUTING.md` now use the
  published 0.11.0 registry tarball **456,733 B** (released 2027-01-02), the
  previous release baseline.
- Pre-update parity facts (measured before touching
  `test/fixtures/build/parity.json`; current build at 0.11.0 literal plus both
  landed 0.11.1 slices):
  - Baseline label: `feature-layout-planner over message-format-leaf over
    0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox
    over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on
    0.10.0 release on 0.9.0 baseline 2b57000`
  - Counts: dist entries 92, non-map dist 89, tarball 108, declarations 85
    (84 `.d.ts` + 1 `.d.cts`).
  - Manifest SHA-256:
    `d18fe5ede6a0679f2de70158eb2110a13f2ecbc233fe1953099cc46b160b135c`.
  - Public declaration hashes:
    - `dist/index.d.ts`:
      `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`
    - `dist/compat/cucumber-html-reporter.d.ts`:
      `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`
    - `dist/compat/cucumber-html-reporter.d.cts`:
      `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`
  - Report SHA-256:
    `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`.
  - Bundle `preChangeBytes`/`ceilingBytes` pairs:
    - `dist/cli.js`: 517,728 / 528,082 B
    - `dist/index.js`: 441,660 / 450,493 B
    - `dist/compat/cucumber-html-reporter.js`: 18,761 / 19,136 B
    - `dist/compat/cucumber-html-reporter.cjs`: 300 / 306 B
  - Pre-update version-bearing outputs: `--version` 7 B SHA-256
    `795d6bc79574d2aec03ad9cfec404bb95083c9dd210e6521e0d4199772d28d44`
    (`0.11.0\n`); `--capabilities` 1,464 B SHA-256
    `6efc95e8791ac1ee0c0686a17f45cbd712d0fd6c886ea174dddba80a2eddb9a0`;
    `--help`/bare usage 4,168 B SHA-256
    `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c`;
    `dist/version.d.ts` declaration hash
    `b6b8854656dca48ff5b9140a28c8e639ca4ef535e08997dcf6c5e105f34410b0`;
    bundles `dist/cli.js` SHA-256
    `50851901c19b43d6c9d65128478ba01fd3e3e0de777cc03fa453069dd40fa211`,
    `dist/index.js` SHA-256
    `90b6a6115ab2ea0d61c9539fe8f9556ffc442f40852347788e1ce1a7432fdda3`,
    compat ESM/CJS SHA-256
    `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` /
    `9b06de9cca8471d62d8e13a3cde0848f6149ce7f97b48301f36f85de0aa32f64`.
- Build and approved parity re-record: `npm run build` green; then through npm
  only:
  `npm run parity:update -- "--baseline=0.11.1 release on feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`.
  Output: `parity fixture updated: 85 declarations, 92 dist entries, 108
  tarball entries`. Required tokens `0.9.0` and `2b57000` are preserved.
- Fixture diff inspection (`test/fixtures/build/parity.json`): only the
  baseline label, declaration manifest SHA-256
  (`d18fe5ed…` → `49016604ba7fdfa438a013b93113b16d9ad58c910f2b1b36fcfa94382e6fe684`)
  and `dist/version.d.ts` declaration hash (`b6b88546…` →
  `defff4eefd7d156e08aac013016e6122f86db48e5312c9532395296bda6672e9`)
  changed. Counts, entry lists, public declaration hashes and report SHA are
  unchanged.
- Post-update measured outputs (build from the bumped version):
  - `--version`: 7 B SHA-256
    `fe8b23410c0d9003e70c141ca726f3c669bbc0bf7e3acb7ba35f23cf7260332b`
    (`0.11.1\n`).
  - `--capabilities`: 1,464 B SHA-256
    `371eeb787f781fe6208724b98808460c69bf463946358d1fa0e672d7b5a322fe`;
    replacing only `0.11.1` with `0.11.0` reproduces the old
    `6efc95e8…` bytes, schema 1 unchanged.
  - `--help` and bare usage unchanged: 4,168 B SHA-256
    `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c`.
  - Default report unchanged: 96,749 B SHA-256 `eba3e404…`.
- Bundle outcome: **all bundle sizes unchanged**, so existing baselines/ceilings
  keep their numbers. Deltas pre → post: `dist/cli.js` 517,728 → 517,728 B
  (0 B, +0.000%; SHA-256 `50851901…` → `1398345b1a6f0a9f9bbef1c0af79f2bb05c758d37fc60870791e3925f6e6b6de`),
  `dist/index.js` 441,660 → 441,660 B (0 B, +0.000%; SHA-256 `90b6a611…` →
  `7ad26b6f39262ff13e494673fc805955cbe5a7a6ded46d158bedfae9c29b0766`),
  compat ESM 18,761 B and compat CJS 300 B byte-identical (same SHA-256s).
  Diff diagnosis: both server bundles differ by exactly one character
  (`0.11.0` → `0.11.1` version literal); no other byte changes. This is within
  the ±500 B diagnostic and far below the 2 % stop; no ceiling update is
  required.
- Version-pin updates from measured output only, no assertion weakened or
  skipped:
  - `test/cli/cli-equivalence.test.ts` (`--version` and `--capabilities` SHA).
  - Capabilities SHA in `test/cli/{capabilities,cli-attachment-roots,email-metadata-cli,pdf-footer-cli,pdf-paper-cli,pdf-sandbox-cli,pdf-tagged-cli,redact-paths-cli}.test.ts`
    and `test/docs/{email-metadata-docs,pdf-footer-docs,pdf-format-docs-s17,pdf-header-docs-s18,pdf-paper-docs,pdf-sandbox-docs,pdf-tagged-docs}.test.ts`.
  - `test/tooling/build-parity.test.ts` (manifest hash, package version,
    re-baseline comment) and `test/tooling/release-docs.test.ts` (repo summary
    pin plus fixture versions `0.11.0` → `0.11.1` so fixture releases match the
    bumped package; guards unchanged in intent).
  - `test/render/smoke.test.ts` (version).
  - Manifest/declaration pins: `test/pdf/pdf-size-warning-api.test.ts`,
    `test/report/display-uri-hardening-s9.test.ts` (manifest prefix only;
    file remains exactly 2,069 lines).
  - Manifest-carrying baseline hashes: `test/render/render-incident-html.test.ts`
    (`e55ee295…` → `0039495ed938e9efcf2c50c4ce597a95e4bc10170cfdfe392d8b69926903c0ec`)
    and `test/summary/redact-paths-summary.test.ts` (`ab7b5739…` →
    `41151b776c696fa48485ce108dda50be88d52c3097fed1445e7bf9750eef27d7`).
  - `test/docs/display-uri-docs-s9.test.ts`: the historical 0.9.0 Breaking
    display-URI guard now anchors to `## [0.9.0]` instead of `## [Unreleased]`;
    the new 0.11.1 `### Changed` section sits above 0.9.0 and broke the old
    broad slice. Assertions are unchanged and now cover the intended 0.9.0
    section only. Existing 0.11.0 PDF feature guards keep reading
    `## [0.11.0]`, where those flags landed (the 0.11.1 Changed section has no
    feature flag changes).

## OpenSpec archive and spec sync

- Both completed `skip_specs: true` changes moved with `git mv` to
  `openspec/changes/archive/2027-01-02-message-format-leaf/` and
  `openspec/changes/archive/2027-01-02-feature-layout-planner/`. No spec
  deltas existed and no main-spec files changed.
- `openspec list`: `No active changes found.` `openspec validate --specs`:
  10 passed, 0 failed (pre-existing long-requirement warnings only, no errors).
  `openspec validate --archived` shows both new archived changes complete (✓);
  12 unrelated historical archived changes keep their pre-existing incomplete
  tasks.
- `docs/CHANGELOG.md` archived evidence links resolve to the new archive paths
  (`proposal.md` and `review-evidence.md` for both slices; link check reported
  no missing local target). `docs/research/architecture-2027-01.md` proposal
  links updated to the archived paths; `docs/BACKLOG.md` B-057 row updated
  concisely to record both 0.11.1 slices landed/archived 2027-01-02 with
  outcome history preserved; B-101–B-109 untouched.

## Writer gate compliance

- Fresh Technical Writer commit `29a283d` (`docs(changelog): write the 0.11.1
  release notes (0.11.1)`) removed the README email byte note and wrote the
  `## [0.11.1] - 2027-01-02` section in `docs/CHANGELOG.md`; it changed only
  `docs/CHANGELOG.md` and `README.md`. The README current-release line
  (`**v0.11.1**`) was set by release-preparation commit `21c6174`, which also
  added the `[0.11.1]` changelog compare links.
- `docs/CHANGELOG.md`: 19 releases, latest 0.11.1, 15 content lines (within the
  ~10-40 target and hard max 40; non-empty), one `### Changed` category with
  two bullets, canonical links to archived proposal/review evidence and the
  architecture research note; no byte/hash/test-count clutter; `[Unreleased]`
  stays empty and top-most.
- `README.md`: 128 physical lines (90-160 gate, 100-150 target), current release
  `**v0.11.1**`, all required canonical links present.
- `node scripts/release-docs.mjs`: `release-docs: CHANGELOG: 19 releases, latest
  0.11.1 (15 content lines); README: 128 lines` / `release-docs: ok` (also wired
  into `npm run release:housekeeping`).
- Independent release-doc review is still pending coordinator (fresh reviewer
  on the 0.11.1 docs/README/changelog).

## Gate results

Full local gate run in the foreground on the final code/doc version, pins,
archive moves and docs edits (before this evidence-only file):

- `npm run hygiene`: **PASS** — `hygiene: checked 1485 tracked files and 1184
  commits`; `ratchet: ok (414 files checked, 14 allowlisted, 59 over soft)`;
  `hygiene: ok`.
- `npm run check`: **PASS** (exit 0) — `i18n:check` 30 passed; assets
  `catalogs.ts` 232 keys / 2 locales, `styles.ts` 46,394 + 1,350 B,
  `client-bundle.ts` 17,487 B (budget 17,500); typecheck, oxlint
  (`--max-warnings=0`), knip (2 pre-existing configuration hints) and
  format:check (467 files) green; build green; coverage suite **249 test files
  passed, 4,893 passed, 64 skipped (4,957 total)**; coverage 96.68 % statements
  / 92.92 % branches / 97.43 % functions / 97.61 % lines.
- `npm run test:e2e`: **PASS** — 1,005 tests: 940 passed, 65 skipped, 0 failed
  in 4.1 min across Chromium, Firefox and WebKit.
- `npm run package:check`: **PASS** (exit 0) — `tolkira v0.11.1`, tarball 108
  entries, 0 `.map`, publint `All good!`, attw green (node10 ignored).
- `npm run build` then `npm run release:housekeeping`: **PASS** —
  `release:housekeeping: tarball: 108 entries, 458098 bytes; tracked files:
  1485`; `release docs: ok (CHANGELOG: 19 releases, latest 0.11.1 (15 content
  lines); README: 128 lines)`; `release:housekeeping: ok`. Tarball growth
  +0.299 % over the published 0.11.0 baseline 456,733 B, under the 10 % limit.
  No tracked tool-cache directories, duplicate root `PRODUCT.md`, unexpected
  root directories, source maps or forbidden allowlist entries.
- All local tests pass; no new dependency, suppression directive or size-ratchet
  allowlist entry was added.

## Pre-release audit

- **Commit identities:** 4 distinct author identities — `Silas Meilbeck`,
  `Silasoa`, `Tolkira`, `dependabot[bot]`; emails classify as 3 GitHub
  noreply/web addresses and 1 project-local alias (`tolkira@local`).
  Committers add one GitHub web-flow address. No private personal address
  category appears.
- **Secret/key scan (value-free):** current tracked tree 0 tracked key/env
  paths; 0 files/0 lines for private keys, GitHub tokens, npm tokens, AWS keys,
  `sk-` keys, Google API keys and Slack tokens. Full history (`git log --all
  -p -U0`) 0 changed lines/0 commits for the same categories and 0 unique key
  paths. Only categories and counts were recorded; no values printed.
- **Email-like strings (value-free):** current tracked tree 116 matches across
  34 tracked files (GitHub noreply/web 16 in 7 files, project alias 1 in 1 file,
  example/fixture 31 in 14 files, URI/`.feature` false positives 68 in 18
  files; 0 outside those categories). Full history 166 changed-line matches
  (GitHub noreply/web 20 across 9 commits, project alias 3 across 2 commits,
  example/fixture 33 across 12 commits, URI/`.feature` false positives 110
  across 14 commits; 0 outside those categories). No private personal email
  domain found.
- **Images/notes:** 27 tracked PNGs (including the 26
  `docs/comparison`/hero rasters), 0 PNG text metadata chunks
  (tEXt/zTXt/iTXt/eXIf); no image changed since 0.11.0 release prep
  (`37209ce..HEAD` PNG log empty), so no new browser chrome, local path,
  personal name or email was added. 0.11.1 CHANGELOG section has 0 local-path
  and 0 email matches; added release-doc lines since 0.11.0 also have 0.
- **GitHub/npm read-only endpoints:** secret-scanning open **0** (total 0);
  open code-scanning **10, all expected Scorecard** (0 open CodeQL, 0
  secret-scanning, 0 Dependabot); `gh secret list` names **`NPM_TOKEN` only**
  (values never read); `npm view tolkira maintainers` reports the established
  project-role alias `tolkira-devs` only; `npm view tolkira version` is `0.11.0`
  (0.11.1 not published).

## Host matrix prerequisite

- **Completed 2027-01-02 on the final candidate tarball built from clean HEAD
  `21c6174`: PASS.** All five required host rows and seven variants from
  `docs/DROP-IN-VALIDATION.md` plus the Seed-Test CJS/ESM compat shim ran on
  `tolkira-0.11.1.tgz` (**458,098 B**, **108 entries**, **0 `.map`**, SHA-256
  `ab1794f9daeb7d291b45bb32c56886331f22624a7b4a63bf66415f2428f14260`, shasum
  `071726ec866191bd5a770544a83825349d171bef`; clean offline install, 17
  packages, no repo link; `--version` `0.11.1`; `--capabilities` `0.11.1`).
  No row failed and no exception was requested. Default/static/German/baseline/
  email-report HTML, plain/details/baseline/German/email/history/slowest/gate/
  redacted summaries, CI, index and compat outputs are byte-identical to the
  stored 0.10.0 baselines and recorded 0.11.0 expectations; manifests are
  normalized-equal except the required `tool.version` `0.11.1`; default email
  matches the recorded 0.11.0 +27 B values (`4,962 / 4,961 / 4,996 / 4,996 /
  4,732 / 4,730 / 4,509` B, rule-removed equal to 0.10.0); 17 temp-only
  Chromium screenshots with 0 failures, 0 console/page errors, 0 non-local
  requests and no horizontal overflow; installed API `summarizeReport` equals
  CLI summaries on all seven and `renderEmail` equals the CLI email. Evidence:
  [`release-host-matrix.md`](release-host-matrix.md) and the 0.11.1 section in
  `docs/DROP-IN-VALIDATION.md`.
- Limitations: host suites, Maven and Docker were not re-invoked (pinned native
  captures reused read-only and hash/byte-verified before and after, as in the
  0.11.0 matrix); browser checks were Chromium-only on Windows; no PDF or
  email-metadata composition rows were re-run because 0.11.1 touches neither
  PDF nor email; the approved producer-payload path exceptions remain (row 2
  report 2 tokens and JSON/CI/index 1 each, row 4 report 28; `--redact-paths`
  removes them to 0).
- Reasoning recorded for the coordinator: no input-adapter, report-shell,
  print/PDF, email or compatibility-shim change is in 0.11.1. The two slices are
  internal seams (`message-format-leaf`, `feature-layout-planner`) whose
  observable outputs were byte-identical at their own gates (coordinator
  accepted the DROP-IN no-host-row exception for each, with the full five-row
  matrix as fallback), and the release version bump changes only version-bearing
  literals (`0.11.1` in `--version`, capabilities, manifest `tool.version` and
  declaration/bundle version literal). Reports, JSON summaries, CI, history,
  email, PDF, help and compatibility outputs are byte-identical apart from that
  version-bearing literal. The full required host rows were run on the final
  candidate tarball for release evidence as recorded above.

## Independent release-doc review (2027-01-02)

Fresh read-only reviewer (not the Technical Writer, not the prep worker, not
the coordinator) returned **PASS** with no BLOCKER/MAJOR and four MINOR notes:
three wording lines in this evidence file, fixed in the host-matrix evidence
commit `51aab39` ("Changed section" wording, dated pushed note, README
current-release attribution to prep commit `21c6174`), and pre-existing
relative README repo-doc links (accepted as pre-existing; release-docs gate
green; optional future doc pass). Changelog facts/budget/links (19 releases,
latest 0.11.1 with 15 content lines), README v0.11.1 at 128 lines,
AGENT-INTERFACE version examples, llms.txt/docs/README changelog links,
compare links and `node scripts/release-docs.mjs` /
`node scripts/release-housekeeping.mjs` all verified. No CHANGELOG or README
edit followed the review.

## CI evidence on pushed commits

- Full gate commit `21c6174`: CI run **53313686553** success (all jobs incl.
  checks on Node 22/24/26, Windows, package, Chromium/Firefox/WebKit e2e and
  e2e-macos), CodeQL **53313686549** success, Container smoke **53313686565**
  success, Scorecard **53313686584** success.
- Host-matrix evidence commit `51aab39` (docs-only): CI run **53315536814**
  success (e2e jobs skipped as docs-only), Container smoke **53315536840**
  success, CodeQL **53315536892** success, Scorecard **53315536861** success.
- Final pre-release housekeeping on clean `main` at `51aab39`: `npm run build`
  + `npm run release:housekeeping` ok (tarball **108 entries, 458,098 B**,
  1,487 tracked files; CHANGELOG 19 releases, latest 0.11.1 with 15 content
  lines; README 128 lines; growth +0.299 % over 456,733 B); `npm run hygiene`
  ok. Local `npm pack` at `51aab39` reproduces **458,098 B**, SHA-256
  `ab1794f9daeb7d291b45bb32c56886331f22624a7b4a63bf66415f2428f14260`
  (identical to the host-matrix candidate; `51aab39` changes only non-packed
  `openspec/**` evidence and `docs/DROP-IN-VALIDATION.md`).

## Remaining before tag

- Explicit user per-version release approval for 0.11.1 (coordinator requests
  now). No tag, npm stage, publish, GitHub Release or issue closure has been
  done.
