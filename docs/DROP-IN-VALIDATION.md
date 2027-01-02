# Drop-in host validation

Fixtures and the unit/e2e gate prove that Tolkira parses, renders and writes its
own reports. They do not prove that a real project can migrate from another
reporter, or that a real producer's artifact survives the adapter unchanged.
This page is the list of real hosts used for that proof.

## When to run

Run the required hosts:

- before every tag, stage or publish;
- before and after a change to an input adapter, the report shell, print, PDF,
  email or the compatibility shim;
- when a release claims a new producer or a drop-in migration.

This is not part of every pull request. A small code change can rely on the
fixture/e2e gate; record in the change why the host rows were not run.

CI itself runs the check gate on Linux (Node 22/24/26) and Windows (Node 22).
Linux runs the browser gate and package smoke; macOS runs the browser and
package checks. A Windows check failure blocks the workflow; the host rows below
remain separate, live-project evidence.

## Required hosts

| # | Coverage | Host and pin | Artifact | Why this host |
| --- | --- | --- | --- | --- |
| 1 | Cucumber legacy JSON and the `cucumber-html-reporter` shim | [`adessoSE/Seed-Test`](https://github.com/adessoSE/Seed-Test), branch `AI-integration-prototype` at `ce2cad890bfda23f49cb9b2c47182f49df846f20` (ESM, Node >= 22.23.4) | `features/<name>.json`; old report HTML; Tolkira HTML | The real seed project that uses the legacy reporter and group/story modes. The `master` branch is CJS/Node 20; use the AI branch for the ESM migration. |
| 2 | Cucumber legacy JSON and Messages | official `@cucumber/cucumber@13.3.0` host; a feature with a screenshot and a passing/failing scenario | `out.json` and `out.ndjson` from `--format json:... --format message:...` | Official producer; the smallest reproducible host for both Cucumber formats. Seed-Test supplies the integration shape. |
| 3 | Playwright JSON | [`debs-obrien/playwright-movies-app`](https://github.com/debs-obrien/playwright-movies-app) at `5d2cdf08e12a454132b6c86b3f72718d257ca460` | Playwright JSON and the native HTML report | Real Next.js + Playwright OSS project with projects, retries, attachments and a deterministic local mock. |
| 4 | JUnit XML | [`spring-projects/spring-petclinic`](https://github.com/spring-projects/spring-petclinic) at `500158f732419217507c7656904b8e6aa1bcc0d6` | Surefire `target/surefire-reports/*.xml`; Surefire HTML for comparison | Popular, safe Java/Maven host; run unit tests in a Maven container, no application database required. |
| 5 | Cucumber JSON from Cucumber-JVM | [`cucumber/cucumber-jvm-examples`](https://github.com/cucumber/cucumber-jvm-examples) at `f71480fba12239cc10c8d1a87fab69cfcf31686c` | `target/cucumber.json` | Official JVM producer; completes the Cucumber producer coverage beyond Node. |

## Optional producer variants

Run these when a release claims that producer, or when a producer-specific field
is suspected. They all feed an existing format adapter; they are not separate
input formats.

| Producer | Host | License | Output |
| --- | --- | --- | --- |
| Behave | [`behave/behave`](https://github.com/behave/behave) examples | BSD-2-Clause | Cucumber JSON (`-f json`) |
| Behat | Behat documentation examples | MIT | Cucumber JSON/Behat JSON |
| cucumber-ruby | [`cucumber/cucumber-ruby`](https://github.com/cucumber/cucumber-ruby) examples | MIT | Cucumber JSON |
| Reqnroll | Reqnroll official examples | MIT | Cucumber JSON via its formatter |
| Karate | Karate official examples | Apache-2.0 | JUnit XML / Cucumber JSON where configured |

## Reference comparisons

These are not hosts; they are the old output we migrate from.

- `cucumber-html-reporter@7.2.0` on the same legacy JSON. The old reporter is
  a visual reference only: 144 installed packages, 7 audit vulnerabilities and
  Bootstrap/jQuery/3D charts in the throwaway probe. Tolkira is one file, no
  CDN and no chart clone. Do not treat pixel parity as a gate.
- `cucumber-html-reporter-SeedTest` is the prototype patch for the official
  Cucumber Messages HTML formatter, not a reporter fork. Its `demo-report.html`
  has no source NDJSON, so it cannot be regenerated as a Tolkira report.

## Protocol

1. Clone the pinned host into a temporary directory or container. Do not modify
   the host repository and do not copy its `.env`, tokens or databases.
2. Run the host's own test suite and capture the native artifact and, where one
   exists, the native HTML report.
3. Run Tolkira on the artifact and, for coverage 1, run the compat shim with the
   host's exact options. For Seed-Test also verify the group-mode
   `output + '.json'` sidecar.
4. Compare content, not pixels:
   - feature/scenario/step counts and statuses;
   - retries/attempts, hooks, expected/unexpected outcomes;
   - metadata, source strip and run-level errors;
   - attachments/screenshots, including inline images and the scenario-level
     skipped-attachment notice;
   - search/filter, responsive layout at 1440x900 and 390x844;
   - print/PDF/email where the change touches them.
5. Capture full-page screenshots at 1440x900 and 390x844 in the temporary
   directory. Do not commit host screenshots or generated artifacts.
6. Record gaps as an issue or a `docs/BACKLOG.md` item. A failing host blocks a
   release or needs a written, approved exception.

Visualisation is partly functional: aggregate counts, per-feature progress,
status matrix, trends and attachment visibility must survive. Charts, pies and
the old Bootstrap shell are not cloned; if a chart carries information that no
Tolkira view carries, record that functional gap.

## Host status

| Host | Last release run | Result | Notes |
| --- | --- | --- | --- |
| Seed-Test | 2026-12-21 | Pass (S9 pre-release build, `0.8.0` literal) | Pin `ce2cad8` (AI branch), host suite reused from `0.7.1`: story 1 feature / 3 scenarios, group 2 / 4, shim sidecar JSON-deep-equal to the old reporter's (one trailing newline); see the S9 block. |
| Cucumber-js host | 2026-12-21 | Pass (S9 pre-release build, `0.8.0` literal) | `@cucumber/cucumber@13.3.0`: 1 feature / 2 scenarios (1 passed, 1 failed) / 5 steps / 2 attachments; 30 browser combinations. |
| Playwright movies-app | 2026-12-21 | Pass (S9 pre-release build, `0.8.0` literal) | Pin `5d2cdf0`, host Playwright 1.62.1: 123 tests (121 passed, 2 skipped), 123 scenarios / 236 step rows; 4 rendered attachments. |
| Spring PetClinic | 2026-12-21 | Pass (S9 pre-release build, `0.8.0` literal) | Pin `500158f`, 18 Surefire XMLs / 79 tests (77 passed, 2 skipped): 20 features / 79 scenarios; the zero-test Postgres document is present but renders no feature. |
| Cucumber-JVM examples | 2026-12-21 | Pass (S9 pre-release build, `0.8.0` literal) | Pin `f71480f`, module `calculator-java-junit-jupiter`: 8/8 scenarios, 54 results (30 scenario + 6 background + 18 hooks). |
| `cucumber-html-reporter@7.2.0` reference | 2026-11-20 | Content PASS | Same fixture; screenshots at 1440/390; no visual parity; old install 144 packages / 7 vulnerabilities. The 0.5 shell was not compared to CHR. |

**`S19` (B-076 final attempt label) host-row check (2026-12-22, S19
implementation tree; pre-release `0.8.0` literal).** All five required rows were
checked on the built `dist/cli.js` with the pinned 0.8.0 host inputs reused from
`%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5`
(host suites, Maven and Docker were not re-invoked; evidence root
`%TEMP%\tolkira-s19-hosts`, outputs and `results.json` not committed; no packed
tarball, full packed matrix at S20). Six input variants were checked: row 1
story JSON, row 2 `out.json` and `out.ndjson`, row 3 Playwright JSON, row 4
Surefire directory and row 5 Cucumber-JSON. All passed (`ROW 1 OK` through
`ROW 5 OK`): every default report (`--title "Host PDF"`) was byte-identical to
the S18 host reference report (row 1 99,151 B, row 2 JSON 80,977 B, row 2 NDJSON
81,295 B, row 3 291,163 B, row 4 286,265 B, row 5 103,384 B), and every
`--json` summary kept its scenario list with no `Final attempt`, `Letzter
Versuch` or `earlierAttempt` token. The row 3 host Playwright artifact has only
`retry: 0` results, so host rows confirm non-retried byte parity; the retried
`Final attempt`/`Letzter Versuch` label is covered by the Chromium
`test/e2e/retry-evidence.spec.ts` (3/3 at 320 px/200 %, no-script and print),
the German 320 px/200 % browser check and the S19 unit tests. Limitations: built
CLI, not a packed tarball; host suites/Maven/Docker were not re-run; host inputs
have no retries; no packed host matrix until S20. Evidence details in
`openspec/changes/ci-gate-agent-model/s19-evidence.md`.

**`S15` (configurable email failed-scenario cap) host-row check (2026-12-22,
S15 implementation tree; pre-release `0.8.0` literal).** All five required rows
were checked on the built `dist/cli.js` with the pinned 0.8.0 host inputs reused
from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker were not
re-invoked; evidence root `%TEMP%\tolkira-s15-hosts`, outputs and `results.json`
not committed; no packed tarball, full packed matrix at S20). Six input variants
were checked: row 1 story JSON, row 2 `out.json` and `out.ndjson`, row 3
Playwright JSON, row 4 Surefire directory, row 5 Cucumber-JSON. All passed
(`EMAIL ROW 1 OK` through `EMAIL ROW 5 OK`): the default API email for every
host summary was byte-identical to the installed 0.8.0 `renderEmail` with the
same fixed clock (row 1 4,929 B `6C807BA6…`; row 2 JSON/NDJSON 4,963 B
`B6B4A9C8…`; row 3 4,699 B `8A43B7EE…`; row 4 4,697 B `24C37590…`; row 5
4,476 B `17AE046C…`), and CLI runs with default email, `--email-limit 1` and
`--email-limit 50` exited 0 with expected row counts and byte-identical `--json`
stdout across the three runs. Host data has 1 failed scenario each in rows 1
and 2 and 0 in rows 3–5, so multi-row cap behavior is covered by the S15
unit/CLI tests and the email fixture browser spec rather than host inputs.
`test/e2e/email.spec.ts`
passed 6/6 on Chromium, Firefox and WebKit (18/18), including the 50-row
configured list at 600 px and 320 px default plus 320 px at 200 % text (all
body elements' computed font sizes doubled once after load; the inline px email
fonts are not affected by the root font-size, and the heading is asserted at
48 px) with a <100 KB file, all 50 rows, at least 100 computed wrapping
cells, no more note, no horizontal overflow, no script and no link. Host
browser checks of the 50-row email and a packed host matrix remain S20.

**`S17` (PDF paper format `--pdf-format a4|letter`) host-row check (2026-12-22, S17 implementation tree; pre-release `0.8.0` literal).** All five required rows were checked on the built `dist/cli.js` with the pinned 0.8.0 host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker were not re-invoked; evidence root `%TEMP%\tolkira-s17-hosts`, PDFs/outputs/`results.json` not committed; no packed tarball, full packed matrix at S20). Six input variants were checked: row 1 story JSON, row 2 `out.json` and `out.ndjson`, row 3 Playwright JSON, row 4 Surefire directory and row 5 Cucumber-JSON. All passed (`PDF S17 ROW 1 OK` through `PDF S17 ROW 5 OK`): default `--pdf` and explicit `--pdf-format a4` produced A4 MediaBox 595.91998x842.88 pt with the same page count/images/12 mm insets as installed 0.8.0 `renderPdf` on the same report HTML (same byte lengths; SHA-256 differs only because Chromium PDF metadata/IDs are not byte-deterministic across runs), and `--pdf-format letter` produced Letter MediaBox 612x792 pt with 12 mm insets and preserved screenshots (row 1 5 pages/2 images, row 2 JSON and NDJSON 4 pages/1 image, row 3 48 Letter pages vs 45 A4 with 0 images, row 4 66 vs 63 with 0 images, row 5 10 pages with 0 images). Default A4 and Letter report HTML/`--json` bytes and capabilities were unchanged by S17; no temp files remained. UXR: the Chromium-only `test/e2e/pdf.spec.ts` Letter smoke passed (4/4 in that spec on Chromium), asserting the German archive text and screenshots, 12 mm insets, Letter MediaBox, no browser URL/footer and equal API/CLI page count; A4 e2e guards stayed green. Limitations: built CLI, not a packed tarball; host suites/Maven/Docker were not re-run; host inputs are English (German/API parity covered by the e2e fixture spec); no packed host matrix until S20. Evidence details in `openspec/changes/ci-gate-agent-model/s17-evidence.md`.

**`S18` (PDF header and page numbers `--pdf-header`/`--pdf-page-numbers`) host-row check (2026-12-22, S18 implementation tree; pre-release `0.8.0` literal).** All five required rows were checked on the built `dist/cli.js` with the same pinned 0.8.0 host inputs from `%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker were not re-invoked; evidence root `%TEMP%\tolkira-s18-hosts`, PDFs/outputs/`results.json` not committed; no packed tarball, full packed matrix at S20). Six input variants were checked: row 1 story JSON, row 2 `out.json` and `out.ndjson`, row 3 Playwright JSON, row 4 Surefire directory and row 5 Cucumber-JSON. All passed (`PDF S18 ROW 1 OK` through `PDF S18 ROW 5 OK`): current report HTML bytes matched S17 exactly and default A4 PDF shape matched S17 on every row; with `--pdf-header --pdf-page-numbers --title "Host <PDF>"`, A4 produced A4 MediaBox 595.91998x842.88 pt and Letter (`--pdf-format letter`) 612x792 pt with 12 mm insets, escaped title and `N/M` page numbers on every page, preserved screenshots (row 1 2 images, row 2 1, rows 3–5 0), no `about:blank`, no `Page N of M` browser footer, no output-path leak and no temp files; a `--locale de` A4 variant also passed with the German `Laufdetails` label. Sizes: row 1 A4 5 pages/166,450 B, Letter 5/166,240 B, de 5/172,702 B; row 2 `out.json` A4 4/157,748 B, Letter 4/158,875 B, de 4/162,380 B; row 2 `out.ndjson` A4 4/158,563 B, Letter 4/159,621 B, de 4/163,566 B; row 3 A4 45/338,342 B, Letter 48/342,967 B, de 45/342,775 B; row 4 A4 63/416,539 B, Letter 66/419,412 B, de 63/419,305 B; row 5 A4 10/191,402 B, Letter 10/191,295 B, de 10/194,657 B. SEC/UXR: hostile title sanitized/escaped/capped with inert text in unit tests and the Chromium e2e hostile API test; templates expose no URL/date/path; page numbers are language-neutral with no catalog key; default A4/Letter options/bytes, report/summary bytes and capabilities unchanged; Chromium `test/e2e/pdf.spec.ts` passed 7/7 including German A4/Letter and API/CLI parity. Limitations: built CLI, not a packed tarball; host suites/Maven/Docker were not re-run; host inputs are English plus the German-locale variant (German/English fixture parity covered by the e2e spec); no packed host matrix until S20. Evidence details in `openspec/changes/ci-gate-agent-model/s18-evidence.md`.

**`S16` (email opt-in failure snippets) host-row check (2026-12-22, S16
implementation tree; pre-release `0.8.0` literal).** All five required rows
were checked on the built `dist/cli.js` with the pinned 0.8.0 host inputs reused
from `%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5`
(host suites, Maven and Docker were not re-invoked; evidence root
`%TEMP%\tolkira-s16-hosts`, outputs and `results.json` not committed; no packed
tarball, full packed matrix at S20). Six input variants were checked: row 1
story JSON, row 2 `out.json` and `out.ndjson`, row 3 Playwright JSON, row 4
Surefire directory and row 5 Cucumber-JSON. All passed (`EMAIL S16 ROW 1 OK`
through `EMAIL S16 ROW 5 OK`): default API emails matched installed 0.8.0
byte-for-byte (row 1 4,929 B `6C807BA6…`; row 2 JSON/NDJSON 4,963 B
`B6B4A9C8…`; row 3 4,699 B `8A43B7EE…`; row 4 4,697 B `24C37590…`; row 5
4,476 B `17AE046C…`), and CLI default/`--email-errors` runs exited 0 with
identical `--json` stdout and report bytes. Rows 1–2 have one failed scenario
each: `includeErrors` added one `Error` label and one snippet (CLI bytes 4,929 →
5,076 B row 1; 4,963 → 5,242 B row 2), and the German CLI run used the `Fehler`
label prefix (row 2's producer message itself contains the word `Error` and a
local path, shown unredacted as documented). Rows 3–5 have zero failed
scenarios: `includeErrors` added no label or snippet and API bytes stayed
identical to default. Limitations: host data has 0–1 failures per row, so
multi-row/multi-snippet and hostile fixture behavior are covered by the S16
unit/CLI tests and the email browser spec rather than host artifacts; host
inputs are English (German CLI was also checked on rows 1–2); no packed tarball
until S20. `test/e2e/email.spec.ts` passed 8/8 per engine (24/24 across
Chromium, Firefox and WebKit), including new opt-in snippet tests in English
and German at 600/320 px and a 50-row hostile-snippet run under 100 KB at
600/320 px plus 320 px at 200% text (all body computed font sizes doubled once
after load; no overflow, script or link). ILA check: 18 `email.*` keys in both
catalogs with `email.errorLabel` `Error`/`Fehler`, German email shows `Fehler`
and no English label prefix, producer text stays verbatim. Host browser checks
of the 50-row snippet email and a packed host matrix remain S20.

**`S24` (incident panel follows active filters) host-row check (2026-12-22,
S24 implementation tree; pre-release `0.8.0` literal).** All five required rows
were re-run with the pinned host inputs and reference outputs reused from the
0.8.0 evidence roots (`%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5`; host suites, Maven and Docker were not
re-invoked; evidence root `%TEMP%\tolkira-s24-hosts`, outputs and `results.json`
not committed). The built `dist/cli.js` was used directly (no packed tarball;
full packed matrix at S20). All five rows passed (`ROW 1 OK` through
`ROW 5 OK`): of 34 no-baseline comparisons, 22 were byte-identical (static
reports, summaries, CI output and the shim sidecar) and 12 non-static HTML
reports differed only by the intended shared client-script update
(`CLIENT_SCRIPT` 15,812 B -> 15,977 B, +165 B), its matching CSP hash and the
embedded report-size digits (+165 B); no other diff was found. All baselines
passed content, count, CSP and baseline-HTML checks; no-flag reports contained
no new markup beyond the shared driver script.
S24 fixture browser specs: Chromium 23/23; Firefox 22/22 and WebKit 22/22 (the
Chromium-only PDF test is skipped on those two engines); 67 passed, 2 skipped.
Limitations: host suites/Maven/Docker were not re-run and no packed tarball was
used; S24 filter-hide/show interactions are covered by the fixture browser
specs rather than host browsers.

**`S25` (collapsible "What happened" incident panel) host-row check (2026-12-22,
S25 review round-1 fixer tree; pre-release `0.8.0` literal).** All five required
rows were re-run on the final built `dist/cli.js` with the pinned 0.8.0 host
inputs and reference outputs reused from `%TEMP%\tolkira-0.8.0-host-row1`
through `%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker were not
re-invoked; evidence root `%TEMP%\tolkira-s25-fixer-hosts`, outputs and
`results.json` not committed; no packed tarball, full packed matrix at S20). All
five rows passed (`ROW 1 OK` through `ROW 5 OK`): of 34 no-baseline comparisons,
16 were byte-identical (all summaries, row 1 shim sidecar) and 18 HTML reports
differed only by the intended S25 shared asset/markup changes. The reused 0.8.0
references carry the S14 client (`CLIENT_SCRIPT` 15,812 B) and CSS
(`REPORT_CSS` 45,310 B); final S25 assets are `CLIENT_SCRIPT` 16,604 B and
`REPORT_CSS` 45,956 B. The total client-script diff against those references is
+792 B (S24 +165 B plus S25 +627 B); the S25 increment over S24 is +627 B
client / +646 B CSS (the round-1 fixer alone is −51 B client / +243 B CSS over
`9c566a0`). The 12 non-static HTML reports differed by the shared `REPORT_CSS`
update (+646 B), the shared `CLIENT_SCRIPT` update (+792 B total vs the reused
references), the matching CSP hash, the two new `client.*` messages, the
interactive incident toggle/detail id where an incident panel exists, and the
embedded report-size digits; the 6 static HTML reports differed only by the
shared `REPORT_CSS` update (+646 B) and report-size digits (static incident
markup stays byte-identical, no toggle/id/script). All baselines passed content,
count, CSP and baseline-HTML checks (non-static baseline HTML sizes: row 1
104,996 B, row 2 86,208 B, row 3 297,156 B, row 4 299,603 B, row 5 109,128 B).
S25 fixture browser specs: incident.spec.ts Chromium 23/23, Firefox 21 passed +
2 skipped, WebKit 21 passed + 2 skipped (Chromium-only PDF tests skipped on
Firefox/WebKit). Limitations: host suites/Maven/Docker were not re-run and no
packed tarball was used; host slowest/filter interactions and the baseline
change-filter combined case remain out of scope (recorded in `docs/BACKLOG.md`);
S25 toggle interactions and print/PDF from a collapsed screen are covered by
the fixture browser specs rather than host browsers.

**`S26` (UI audit bug-fix pass: query normalization, detail-row cap/note,
canonical URL cleanup, deferred deep-link focus and slowest-panel filter
visibility) host-row check (2026-12-23, S26 review round-1 fixer tree;
pre-release `0.8.0` literal).** All five required rows were re-run on the final
built `dist/cli.js` with the pinned 0.8.0 host inputs reused from
`%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5`
(host suites, Maven and Docker were not re-invoked; evidence root
`%TEMP%\tolkira-s26-fixer-hosts`, outputs, `results.json` and
`browser-smoke.json` not committed; built CLI, not a packed tarball; full
packed matrix at S20). All five rows passed (`ROW 1 OK` through `ROW 5 OK`)
against the verified S26 implementation outputs in `%TEMP%\tolkira-s26-hosts`:
of 69 generated content outputs (excluding per-row `result.json`), 50 were
byte-identical (static reports, summaries, CI Markdown, shim sidecar) and 19
non-static HTML reports differed only by the intended review-fix shared
client-script/catalog update (`CLIENT_SCRIPT` 16,995 -> 16,999 B, +4 B; only
the existing `client.searchNote` plural message copy, not its catalog
description, is in the embedded JSON block, +33 B en/+35 B de; total +37 B
en/+39 B de including CSP hash and report-size digits; `REPORT_CSS` 45,956 B
and `BASELINE_SCRIPT` 3,133 B unchanged at that S26 review-fix check;
historical post-S26 CI fix CSS is 45,979 B and current CSS hardening final is
46,074 B, see below), its
matching CSP hash and the embedded report-size digits; static reports stayed
byte-identical (the S26 implementation check itself had 50 identical and 19
non-static HTML diffs at `CLIENT_SCRIPT` 16,604 -> 16,995 B, +391 B; the
review fix raised the client cap stepwise to 17,500 B, measured 16,999 B with
501 B headroom). All baseline summary/HTML/CSP checks passed (final baseline
HTML sizes row 1 105,424 B, row 2 86,636 B, row 3 297,584 B, row 4 300,031 B,
row 5 109,556 B). S26 fixture browser specs (Chromium first, then all engines in
the gate): `ui-audit-s26.spec.ts` 14/14 (including German singular search-note
wording and the `?query=@a#scenario-1-25` note refresh), `search.spec.ts` 7/7,
`search-state.spec.ts` 14/14, `slowest.spec.ts` 10/10 per engine; full gate
741 tests, 721 passed, 20 skipped across Chromium/Firefox/WebKit. Chromium
UXR/ILA browser smoke on the built host outputs (row 1 story, row 1
`--slowest 3`, row 2 German `out.ndjson`, rows 3-5; 1440x900, 390x844,
320x700 at 200% text) passed with no errors or remote requests and every field
identical to the implementation smoke: whitespace search kept all rows visible,
localized live count, hidden note and removed `query`; row 1 deep link focused
the target summary while a hidden `?hide=passed` target stayed hidden/unfocused/
open false; the slowest panel hid on search/status filter and restored on clear;
no horizontal overflow (raw document -15 px scrollbar gutter); German showed
`Bestanden`/`Fehlgeschlagen` with no English fallback. Limitations: host
suites/Maven/Docker were not re-run; real-host browser smoke is Chromium-only
(fixture e2e covers all three engines); no
packed tarball/full packed matrix until S20. Evidence details in
`openspec/changes/ci-gate-agent-model/s26-evidence.md`.

**`S26` pre-hardening CI overflow repair (2026-12-23, issue #38, `26c2a3b`; historical/pre-hardening, superseded by CSS hardening below).** The
main-branch Chromium Linux e2e failure in `test/e2e/slowest.spec.ts:235`
(German slowest panel at 320 px and 200% text; `ol.triageList` scrollWidth -
clientWidth = 15 > 1) was root-caused to `.triageCounts`: at 320 px with the
Linux 15 px scrollbar gutter, 32 px root font, `.shell` 1rem padding and
`.triage` 1.25rem padding + 1 px borders, the list has 159 px content width
while the unwrapped word `Fehlgeschlagen` is ~174 px in Linux DejaVu Sans
(Windows Segoe UI ~157 px, so the local Windows gate passed; simulating wider
glyph spacing reproduced 17 px overflow). `src/render/report.css` now gives
`.triageCounts` `overflow-wrap:anywhere` (regenerated `src/render/styles.ts`
via `npm run assets`); existing `.triageFeature` (labels + feature names),
`.triageScenarios a`, `.triageReason` and `.scenarioSource` already wrap
anywhere, and `.triageItem` already has `min-width:0`. No markup, client
script, catalog, `BASELINE_CSS`/`BASELINE_SCRIPT` or compat change; the
existing test remains strict and a unit CSS assertion was added. Historical
measured assets at `26c2a3b`: `REPORT_CSS` 45,979 B (+23 B, SHA-256 `b60c10f8…`),
`CLIENT_SCRIPT` 16,999 B (`a93999cb…`, unchanged, 501 B headroom under
17,500 B), `dist/cli.js` 492,634/493,000 B (366 B headroom), `dist/index.js`
418,821/419,000 B (179 B headroom), compat 18,696/300 B under 18,715/306 B
(19/6 B); no ceiling changed. Historical report/parity/golden/pin updates:
parity report `085d73cd…` (also display-uri prefix), `slowest-s14`/
`slowest-cli-s14` plain report `2c89b285…`, characterization/golden/chunk/PDF/
logo/third-party pins re-pinned (full details in `s26-evidence.md`). Historical
host outputs were regenerated from the existing `%TEMP%\tolkira-0.8.0-host-row1`..`row5`
inputs into `%TEMP%\tolkira-s26-ci-fix-hosts` (outputs not committed; host
suites, Maven and Docker not re-invoked; built CLI, not packed tarball): all 70
content outputs compared with `%TEMP%\tolkira-s26-fixer-hosts` show 39
byte-identical (all summaries, CI Markdown, shim sidecar/baseline JSON) and 31
HTML reports exactly +23 B (shared `REPORT_CSS` addition plus updated embedded
report-size digits; 0 unexpected diffs), baseline HTML rows 1-5 105,447 /
86,659 / 297,607 / 300,054 / 109,579 B and row 1 `--slowest 3` 100,882 B.
Historical gate at `26c2a3b`: non-S27 unit/coverage 189 files, 3,981 passed, 63
skipped (coverage unchanged 96.5% / 91.77% / 97.34% / 97.56%); the untouched
pre-existing red S27 contract suite was then the only `npm run check` failure
(`scripts/visual-gallery.mjs` missing); `npm run test:e2e` 741 tests, 721
passed, 20 skipped, 0 failed across all engines including `slowest.spec.ts`
30/30. No packed host matrix yet (S20 remains open).

**`S26` post-fix CSS hardening (2026-12-23, issue #38; current final; supersedes the `26c2a3b` asset/pin/host values above).** Follow-up UXR/DAR fixer found two remaining 320 px + 200% German overflow paths under Linux DejaVu metrics: `.triage h2`/`.triageLead` had no wrapping (86/35 px text overflow, 46 px section overflow) and `.triageStatus { flex:none }` refused to shrink inside `.triageFeature` (German `Fehlgeschlagen` 15 px overflow; `.triageScenarios a` max-content column also shrinkable). `src/render/report.css` now gives `.triage h2` and `.triageLead` `overflow-wrap:anywhere`, changes `.triageStatus` to `flex:0 1 auto;min-width:0;overflow-wrap:anywhere`, and changes `.triageScenarios a` to `grid-template-columns:minmax(0,max-content) minmax(0,1fr)`; `npm run assets` regenerated `src/render/styles.ts`. No markup, client script, catalog, `BASELINE_CSS`/`BASELINE_SCRIPT` or compat change. Browser specs (`slowest.spec.ts` German 320 px/200% and `responsive.spec.ts`) now assert slowest heading/lead/rows/list and opened triage panel title/lead/rows/list/statuses/scenario links stay within bounds with `scrollWidth-clientWidth <= 1`; the existing strict test is kept and unit CSS assertions pin the rules. Final measured assets: `REPORT_CSS` 46,074 B (+95 B, SHA-256 `45e90718…`), `CLIENT_SCRIPT` 16,999 B (`a93999cb…`, unchanged, 501 B headroom under 17,500 B), `dist/cli.js` 492,729/493,000 B (271 B headroom), `dist/index.js` 418,916/419,000 B (84 B headroom), compat 18,696/300 B under 18,715/306 B (19/6 B), `BASELINE_CSS` 1,350 B / `BASELINE_SCRIPT` 3,133 B unchanged; no ceiling changed. Final pins: parity declaration manifest `aa9bcc03…` unchanged, parity report `79bfda0b…` (also display-uri prefix), characterization `0d03c2ce…`/`317fbeff…`/`2bb1b6f7…`/`b14699fd…`/`79bfda0b…`/`451b8c6f…`/`e2aea786…`/`5476b3a3…`/`1b1b03a8…`, trends `b0eb4812…`, chunk matrix `bd347ca6…`/`d4a7cd4c…`/`5670163c…`/`c8f0fdb2…`/`c6c3d9a1…`/`95e69460…`/`2abce965…`/`d97ceea8…`/`d1250796…`/`24f5c4d2…`, slowest plain `b5fad79b…`, logo `f29cdae1…`, third-party static `68b29dee…`, PDF S17 `93fcf723…`/S18 `f77b8413…`, goldens and `parity.json` re-pinned (full details in `s26-evidence.md`). Host outputs were regenerated from the existing `%TEMP%\tolkira-0.8.0-host-row1`..`row5` inputs with the rebuilt CLI into `%TEMP%\tolkira-s26-hardening-hosts` (outputs not committed; built CLI, not packed tarball; host suites, Maven and Docker not re-invoked): all five rows passed and 70 content outputs compared with `%TEMP%\tolkira-s26-ci-fix-hosts` (including generated `row2/baseline-flipped.json` baseline JSON; historical 69-output count excluded it) show 39 byte-identical (all summaries, CI Markdown, shim sidecar/baseline JSON) and 31 HTML reports every one exactly +95 B (shared `REPORT_CSS` plus updated report-size digits; 0 unexpected diffs), baseline HTML rows 1-5 105,542 / 86,754 / 297,702 / 300,149 / 109,674 B and row 1 `--slowest 3` 100,977 B; Chromium host browser smoke was not re-run for the new outputs. Current gate: `npm run check` 190 files, 4,008 passed, 64 skipped (4,072 tests); `npm run test:e2e` 741 tests, 721 passed, 20 skipped, 0 failed across Chromium/Firefox/WebKit including `slowest.spec.ts` 30/30; `npm run package:check` green (100 entries); `npm run hygiene`, `openspec validate ci-gate-agent-model --strict` and `npm audit --audit-level=high` green. Review status: CSS hardening reviews PASS on 46abc9d (SCR, CR, DAR, STR and UXR all PASS); `26c2a3b` and S26 review records remain historical for commits through `31f10ac`/`26c2a3b`. No packed host matrix at the S26 hardening snapshot (S20 packed matrix later completed on 2026-12-23; see the S20 block below).

**S20-B local dev-tooling availability note (2026-12-23, not a host-matrix result).** S27's local-first visual gallery is available in the workspace as `npm run visual:gallery` (`scripts/visual-gallery.mjs`, documented in `docs/agents/visual-history.md`): it writes non-clobbering visual-history runs under gitignored `.tmp/visual-history/`, is not packed in the tarball, launches no browser in default tests and adds no CI gate or `npm run check` step. It is dev tooling only (not a product feature and not a drop-in host row). The S20 packed five-row host matrix is recorded immediately below (task 21.3 completed).

**S20 packed `0.9.0` five-row host matrix (2026-12-23, task 21.3 / S20-C — completed, candidate `a32fd56`).** All five required rows ran against the **packed `tolkira-0.9.0.tgz` tarball CLI and API** (packed with release-pinned npm **12.2.3** on Node v26.15.1 in a clean `git archive 881a3fa` export; installed into an isolated global prefix; `--version` = `0.9.0`, `package:check` 100 entries, publint `--strict` and attw pass): tarball **878,807 B**, SHA-256 `e9ae455f9e5442d12d06f5b88d947bc09e77486d8d6d517cc23e282732597ede` (byte-identical to the earlier npm 10.8.2 pack). Using the pinned host artifacts (`%TEMP%\tolkira-0.8.0-host-row1`..`row5`, native pins from the table above), all five rows passed: row 1 story 1 feature / 3 scenarios (2 passed, 1 failed) plus group mode 2 / 4 (shim HTML with host metadata; `output + '.json'` sidecar JSON-deep-equal to the old reporter sidecar apart from one trailing LF); row 2 legacy JSON and Messages both 1 / 2 (1 passed, 1 failed), summary byte-identical across the two formats, 2 inline PNGs each; row 3 Playwright 3 features / 123 scenarios (121 passed, 2 skipped), 236 steps, 4 attachments; row 4 Surefire 20 features / 79 scenarios (77 passed, 2 skipped), zero-test Postgres XML renders no feature; row 5 Cucumber-JVM 3 features / 8 scenarios (8 passed), 54 results and 18 hook attachments. Every default `--json` summary was deep-equal to both the stored 0.8.0 reference and installed `tolkira@0.8.0` `summarizeReport`. Extra checks passed: 20/20 Chromium checks at 1440x900 and 390x844 (no horizontal overflow, search/status filter, print media, CSP, zero console/network errors); skipped-attachment probe (`warnings.skippedAttachments` and visible notices); default A4 and Letter PDFs with `--pdf-header`/`--pdf-page-numbers` (correct MediaBox/insets, `N/M` on every page, no browser footer/path leak); email default byte-identical to installed 0.8.0 on these named-feature inputs, `--email-limit` caps and `--email-errors` snippets working; `--details` (exit 0 with surface, exit 2 with only `--out`, schema 2 unchanged, HTML byte-identical), `--fail-on` (exit 3 on match, 0 with `gate.triggered: false` on non-match, 2 on `passed`) and `--baseline` (named lists/caps/panel/filter). **Limitations:** host suites, Maven and Docker were **not** re-invoked (Docker daemon off on this Windows host; pinned native host outputs reused); browser/PDF checks were Chromium on Windows (DejaVu/Linux layout differences covered by CI); row 3 host inputs contain no retried attempts (`Final attempt` covered by e2e). Final-candidate tarball parity on `a32fd56` (npm 12.2.3): **879,878 B** (100 entries, SHA-256 `3260c0365e6d1747db680a3784c843604854ed03cdeb0386a74ccb5ddbf5426d`), identical to the matrix tarball in all 81 `dist/` files and differing only in 5 packed docs. Full per-row evidence in `openspec/changes/ci-gate-agent-model/s20-host-evidence.md`; task 21.3 ticked.

**Post-S20-C packed-bytes note (2026-12-24, S28).** Post-S20-C documentation
and S28 code fixes changed packed bytes (`SECURITY.md` and
`docs/AGENT-INTERFACE.md` are packed; S28 also changed `dist/` bundles and
`dist/report/index-run.d.ts`), so the S20 tarball hashes
(`878,807 B`/`e9ae455f…` and `879,878 B`/`3260c036…`) are historical and must
not be claimed for the S28 tree. S28 re-packed the candidate at `883,930 B`,
SHA-256 `e64ee8dc2ac07dc49cdb5cdbd9227214d6d6af653a09330f30651e496c88d729`,
100 entries (identical with npm 12.2.3 and local npm 10.8.2; see the S28 entry
below). The final tag candidate still records its own fresh tag-commit pack
hash at tag preparation.


**`S14` (slowest scenarios opt-in panel) host-row check (2026-12-22, S14
implementation tree on `6cae4a5`; pre-release `0.8.0` literal).** All five
required rows were re-run with the pinned host inputs and reference outputs
reused from the 0.8.0 evidence roots (`%TEMP%\tolkira-0.8.0-host-row1`
through `%TEMP%\tolkira-0.8.0-host-row5`; host suites, Maven and Docker were
not re-invoked; evidence root `%TEMP%\tolkira-s14-hosts`, outputs and
`results.json` not committed). The built `dist/cli.js` was used directly (no
packed tarball; full packed matrix at S20). All five rows passed (`ROW 1 OK`
through `ROW 5 OK`): all compared no-baseline outputs (default, static,
German, localised, row 1 shim story/group/sidecar and row 4/5 static/JSON
reports and summaries) were byte-identical to the pinned 0.8.0 references,
and the baselines passed content, count, CSP and baseline-HTML checks. With
the opt-in `--slowest 3` flag on every row input (row 1 story, row 2
`out.json`/`out.ndjson`, row 3 Playwright JSON, row 4 Surefire directory,
row 5 Cucumber-JSON), each report contained the English slowest panel
heading, shown-row note and list (host runs use default English; German labels
are covered by the fixture browser tests) while its `--json` summary stayed
byte-identical to the no-flag run; no-flag reports contained no slowest
markup. The S14 fixture browser spec passed 6/6 on each of Chromium, Firefox
and WebKit (18/18).

**`S14` review-fixer host-row re-check (2026-12-22, final S14 review-fixer
build; pre-release `0.8.0` literal).** All five required rows were re-run on
the current built `dist/cli.js` with the same pinned 0.8.0 host inputs and
references (`%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5`; evidence root
`%TEMP%\tolkira-s14-fixer-hosts`; host suites, Maven and Docker were not
re-invoked; no packed tarball). All five rows passed (`ROW 1 OK` through
`ROW 5 OK`): 34/34 compared no-baseline outputs were byte-identical to the
pinned 0.8.0 references (row 1: 11 including shim story/group/sidecar, row 2:
12 across JSON/NDJSON, row 3: 3, row 4: 4, row 5: 4), and baseline/content/
CSP checks passed. With opt-in `--slowest 3` on every row input (row 1 story,
row 2 `out.json`/`out.ndjson`, row 3 Playwright JSON, row 4 Surefire
directory, row 5 Cucumber-JSON), each report contained the `Slowest scenarios`
heading, shown-row note and list, used the always-available `triageMore`
feature class (no `.baselineFeature` dependency) and kept `--json` stdout
byte-identical to the no-flag run; no-flag reports contained no slowest
markup. New slowest report sizes/hashes (superseding the pre-fixer values
after removing the extra label prefix and changing the feature class):
row 1 story 98,753 B
(`22A38B15E96CE7DD6F7134D68EA06B9D517EBD1DDA375991E1E627BF35E17D44`),
row 2 `out.json` 80,280 B
(`D85231F3B9555A9C85E4A78E4164A2DF0F7415A3A9A934A19204FEDAB60C5FDE`), row 2
`out.ndjson` 80,598 B
(`FB2489F300D146FFB39234EEFB269661D0501C08A53E83C63016C34FEF30824E`), row 3
290,960 B
(`9F3B190CBB0E6A3581BF9B581F9286945F7BD90E154CAB914B09B41EB24BC38F`), row 4
286,296 B
(`32F33ECE3D7EECDE72B32C4B4E4A923ED4873AAC4F97AD357A16CD0E913B86E1`), row 5
103,188 B
(`5AF71CC4B3FB1B15256DC2EFEF31D7298949B0FC4ABAF6F071EF688BFDB4D643`).
Limitations: host suites/Maven/Docker were not re-run and no packed tarball
was used; host slowest runs use default English (German plus visual
distinction with/without baseline, dark, print and 320 px are covered by
`test/e2e/slowest.spec.ts`); no PDF host row was run. The S14 fixture browser
spec passed 7/7 on each of Chromium, Firefox and WebKit (21/21).

**`S13` (Playwright file-level grouping option) host-row check (2026-12-22,
S13 implementation tree based on `2af0a3a`; pre-release `0.8.0` literal).**
Row 3 was re-run with the pinned Playwright movies-app input reused from
`%TEMP%\tolkira-0.8.0-host-row3\report-check\playwright.json` (host suite and
Next.js app not re-invoked; evidence root `%TEMP%\tolkira-s13-host-row3`,
outputs and `evidence.json` not committed). The built `dist/cli.js` was used
directly (no packed tarball; full packed matrix at S20). Default and explicit
`--playwright-group-by project` were byte-identical to the pinned 0.8.0 row-3
outputs: report 289,651 B
(`BE45D85895CC97A3C6A45FCFE67870118C4394E832EB185FA3B2758A0094AD77`), summary
73,582 B
(`FFCF5697E8B6FD8B86F09ECD18EE1BEE22A8A0C0B6F9299F0C4BFB292E419623`), 3
features / 123 scenarios (121 passed, 2 skipped) / 236 step rows. With
`--playwright-group-by file`, the run splits into 40 project › file features
with the same 123 scenarios (121 passed, 2 skipped), 236 step rows and
unchanged scenario identity (URI/name/status/order equal after stripping
`feature`): report 324,433 B
(`C04B9F84D2D5EA1DE9055D52092A77D0AFA0326EBE3B68A3F4B73860B65D5482`), summary
78,145 B
(`990DEAA8D8FDD5E44A6E126600838D970686376A7CDBD00D3D975AD054627C33`).
Same-mode file baseline comparison was clean (`newFailures: 0, fixed: 0,
stillFailing: 0, notInThisRun: 0, added: 0, other: 119, ambiguous: 2`); the
default-mode baseline compared against the file-mode run mismatched all rows
(`added: 123, notInThisRun: 123`), confirming grouping-mode baseline identity.
The S13 fixture browser spec passed 2/2 on Chromium (default and file
grouping); the report shell is unchanged, so no additional host browser smoke
was run for this row.

**`S23` (B-095 bounded input/compat handle reads) host-row check (2026-12-22,
build commit `6118d55`; production code last changed in
`28144e1`/`2599899`; `b1f6589`/`6118d55` scripts/tests only; later `d5908ac`
changed a dev script and test only).** S23 changes the input loader and compat
`ignoreBadJsonFile` read path,
so all five required rows were re-run on the current build using the pinned
host inputs and reference outputs reused from the S9/0.8.0 evidence roots
(`tolkira-0.8.0-host-row1` through `tolkira-0.8.0-host-row5` under `%TEMP%`;
host suites, Maven and Docker were not re-invoked). All five rows passed
(`ROW 1 OK` through `ROW 5 OK`): 34/34 compared no-baseline outputs were
byte-identical (default, static, German, localised and baseline reports;
summaries; row 1 shim story/group/sidecar; row 4/5 static/JSON outputs), and
the baselines passed content, count, CSP and baseline-HTML checks. The default
report hash `d941cd76…` is unchanged. Focused S23 evidence: `npm run check`
green (165 files, 3,801 passed, 63 skipped; 96% statements), `package:check`
100 entries, hygiene ok, strict OpenSpec valid, `npm audit` 0 vulnerabilities,
stress probe 100 passed (236,546 B), parity-metadata e2e 12/12 across
chromium/firefox/webkit. Windows skipped the POSIX-only FIFO/device/
symlink-swap loader tests and POSIX mode/symlink bench tests; those are covered
by POSIX CI/hosts. Detailed bundle and alert dispositions are in
`openspec/changes/ci-gate-agent-model/s23-evidence.md`.

**`S9` (B-067 canonicalize-then-redact display-URI hardening) host-row check (2026-12-21, final tree `454bc89`).** All five
required rows ran on the final packed S9 build `tolkira-0.8.0.tgz` (837,269 B,
100 entries, SHA-256
`318A991FAA09A9E7BD082C9B2338150231B1FA661E15692D314B567B8BB225C4`; version
literal `0.8.0` because the 0.9.0 bump follows this slice). It was clean-installed
into a temporary tool directory (`npm install <tarball>`, 17 packages, no repo
link; `--version` printed `0.8.0`, `--help` printed `Usage: tolkira ...`, 0
vulnerabilities). Host pins and producer artifacts were reused unchanged from
the pinned S4/S8/0.8.0 evidence roots; the host suites, Maven and Docker were not
invoked. Environment: Windows 11 Pro 10.0.26300, Node v26.15.1, npm 10.8.2,
Playwright 1.65.1 / Chromium 159.0.8154.6. Build commit `454bc89` (production
code last changed in round-2 fixer `be75462`; later commits docs/tests-only).
Evidence root: temporary `%TEMP%\tolkira-s9-hosts` (tarball, clean-install tool,
row outputs, probe fixtures/results, browser smoke and screenshots; nothing
committed).

All five rows passed their recorded checks (`ROW 1 OK` through `ROW 5 OK`). All
69 host output files are byte-identical (size and SHA-256) to the S8 final
`1eeaa5f` outputs (69/69 identical, zero differences; `results.json` equal after
temporary-path normalization), so the S4 comparison stands unchanged: 62
byte-identical and the 7 baseline Markdown CI bodies differ only by S6's
`Duration` -> `Test time` label. None of the five pinned host inputs contains an
S9 edge/encoded/relative-canonical URI, so S9 changes no host display text,
baseline identity or report byte; raw log/attachment/compat-sidecar invariants
stay unchanged. The default report hash is unchanged:
`d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701` (93,859 B from
the packed CLI on `test/fixtures/legacy/happy.json` with `--title
Characterization`).

**S9 privacy/canonical probe (packed CLI, 139 checks, 0 failures).** A fresh
Messages edge fixture (12 scenarios; `%TEMP%\tolkira-s9-hosts\probe`, results in
`probe-results.json`) was run through the packed CLI. Canonical decoded display
results matched the S9 contract: `file:///home/alice/proj/login%20x.feature` ->
`proj/login x.feature`, `file://alice%2Fbob%40localhost/home/alice/proj/authority.feature`
-> `proj/authority.feature`,
`file:///home/alice/proj/caf%C3%A9.feature` -> `proj/café.feature`,
`\\server\share\Users\alice\proj\win.feature` -> `share/proj/win.feature`,
`file:///home/alice/proj/%C2%9Dfoo/login.feature` -> `proj`, the CSI control
case -> `proj/csi.feature`, gap-transparent `%4\u00071` -> `proj/A.feature`,
ordinary path `@` -> `@scope/pkg/login@x.feature`, home-only -> `""` with
`Feature` fallback, and relative `features/log%20in.feature` -> `features/log
in.feature` (`features\win.feature` -> `features/win.feature`). Assertions
covered: report HTML `<h2>`, `data-uri`, `data-copy-uri`/`data-copy-feature`/
`data-copy-scenario`; summary JSON; `--details` environment (producer
`proj/runner café-1`, runtime `proj/runtime v1`, os `proj/os 1`, cpu
`proj/cpu`, protocol `proj/protocol`, CI name/url/revision/branch/tag de-homed);
step-definition source labels in summary and report `definitionSource`
(`proj/steps/login.steps.ts:12`, `proj/steps/café.steps.ts:7` on an ambiguous
row); manifest failure `uri` (`proj/login x.feature`, `proj/authority.feature`);
Markdown, GitHub (`file=proj/login x.feature,line=6,col=2`), Azure and generic
CI bodies; `--index` Markdown body; legacy JSON adapter (named features kept,
source URIs `features/login x.feature`, `features/café.feature`,
`features/win.feature`, `features/csi.feature` across summary/report/manifest/
CI); and the compat shim (sidecar raw URI
`file:///home/home/alice/proj/features/caf%C3%A9.feature` unchanged while
report/summary display `features/café.feature`). Stored old baseline rows with
raw encoded absolute/relative URIs (`login%20x.feature`,
`alice%2Fbob%40localhost/...`, `caf%C3%A9.feature`,
`features/log%20in.feature`) re-normalised and matched all 12 current scenarios
(`notInThisRun` 0, `added` 0, `fixed` 0, `newFailures` 1 for the flipped login
row); the old baseline file hash was unchanged and baseline summary/HTML/CI/
index were clean. The re-baselined canonical baseline produced zero differences
(`newFailures` 0, `fixed` 0, `notInThisRun` 0, `added` 0; unchanged file hash),
and re-baselined HTML/CI were clean. Raw attachment/log bytes naming `alice`,
`bob` and `@localhost` (plus a raw sentinel line) stayed verbatim in HTML while
display metadata/summary/manifest/CI stayed clean; raw
input bytes were unchanged. All emitted display URIs round-tripped through the
packed CLI unchanged (idempotent). No `alice`, `bob` or `@localhost` leaked on
any display surface. The existing source-level S9 CLI unit suite
(`test/display-uri-cli-s9.test.ts`) also passed 12/12, covering the internal
raw model-URI invariant and direct baseline compare. Recorded probe hashes
include report 99,433 B (`06F1ACF0...`), manifest 1,057 B (`14A1B943...`),
baseline HTML 105,050 B (`EA299E73...`), baseline CI 729 B (`A6F8F805...`),
re-baselined HTML 104,703 B (`A35D2160...`), re-baselined CI 652 B
(`457AA5AC...`), legacy HTML 80,431 B (`21BABFBE...`), compat HTML 72,195 B
(`8553A528...`), compat sidecar 561 B (`DC5579FD...`), raw HTML 75,298 B
(`D332C14F...`) and characterization HTML 93,859 B (`D941CD76...`).

Chromium smoke from the S4 approach passed on every row: default, baseline and
static baseline reports load with no console/page errors or external requests,
CSP hashes/directives stay intact, baseline filter selections (`Fixed`, `New
failures`, `Changed`, `All`), live `N of M scenarios visible` text, `?change=`
URL state, All reset, empty-state copy (rows 3-5 `New failures`) and panel stay
intact, and static baseline has 0 scripts, no filter and all details open. No
horizontal overflow at 1440x900, 390x844 or 320x700 at 200 % text (document
-15 px scrollbar gutter, body 0). Print-media emulation kept panel
`break-inside: auto`, list rows `avoid`, hidden topbar/toolbar and no overflow.
35 full-page screenshots (7 per row: default 1440x900 and 390x844; baseline
1440x900, 390x844 and 320x700 at 200 %; static baseline 1440x900 and 390x844)
were captured in `%TEMP%\tolkira-s9-hosts\row1..5\shots` and are not committed.

| Row | Host pin | S9 result and evidence |
| --- | --- | --- |
| 1 — Seed-Test legacy JSON and compat shim | `adessoSE/Seed-Test` branch `AI-integration-prototype` at `ce2cad890bfda23f49cb9b2b47182f49df846f20` | **Pass.** No-baseline story 97,492 B (`B0CAE83B...`), group-directory 116,191 B (`F6CB0FBE...`), group-sidecar 115,210 B (`638DB62E...`), static 76,459 B (`3BDEBC19...`), summaries 3,497/4,446/4,446/3,497 B and shim story 98,075 B (`4F9A125D...`), group 116,660 B (`02F3EF24...`), sidecar 21,579 B (`F2DCD170...`) are byte-identical to S8/S4. Baseline HTML 103,319 B (`B27CE8B9...`), summary 4,257 B (`66DE0063...`), static baseline 78,785 B (`7923FE71...`) and CI 698 B (`451284C60E0D55CA1FE368BFEA16C05561C02FCDB245C3D165480B685D6B730F`) are identical to S8; CI is +1 B vs S4 only from S6 `Duration` -> `Test time`. Counts/filter unchanged: 1 new failure / 1 fixed / 1 added; Fixed 1 / New failures 1 / Changed 3 / All 3 of 3. |
| 2 — Cucumber legacy JSON and Messages | official `@cucumber/cucumber@13.3.0` host; `out.json` 3,302 B and `out.ndjson` 9,974 B | **Pass.** Both real-feature inputs keep default/static/German reports and 2,191 B summaries byte-identical to S8/S4. Existing out.json 84,531 B (`6D2719C1...`), out.ndjson 84,849 B (`EF481517...`), flipped baseline 85,209 B (`923AC906...`), flipped static 60,809 B (`F069D22B...`), summaries 2,504 / 2,973 B, CI existing 741 B (`F0BB2A12441B3126033C85A782F950B72AC93D75704EE5F2880947F6E041D3B7`) and flipped 935 B (`B57B5556318C347DA7C60F191FA01C4E0B6374E4E4C7E29120B021EB5B1A2323`) are identical to S8; CI is +1 B vs S4 only from S6 label. Counts/filter unchanged: existing 0 new / 0 fixed / 1 still failing / 1 other; flipped 1 new / 1 fixed; Fixed 1 / New failures 1 / Changed 2 / All 2 of 2. |
| 3 — Playwright movies-app | `debs-obrien/playwright-movies-app` at `5d2cdf08e12a454132b6c86b3f72718d257ca460` | **Pass.** No-baseline default 289,651 B (`BE45D858...`), summary 73,582 B (`FFCF5697...`), static 269,496 B (`C04CE8A3...`), baseline HTML 295,626 B (`B6E1AB40...`), summary 74,539 B (`1EC979DC...`) and static baseline 271,971 B (`24E65683...`) are identical to S8/S4. CI 715 B (`D480B2395B87D4B26609026D4BDA1F50B790F6CC8F847C43A43E6933CEA64367`) vs S4 714 B only S6 label. Panel headings, counts and filter unchanged: 2 fixed / 1 not in run / 117 other / 2 ambiguous groups; Fixed 2 / New failures 0 (empty state) / Changed 2 / All 123 of 123. |
| 4 — JUnit XML | `spring-projects/spring-petclinic` at `500158f732419217507c7656904b8e6aa1bcc0d6` | **Pass.** No-baseline default 284,753 B (`1B1F4485...`), JSON 44,080 B (`77559D16...`), static HTML 264,944 B (`E9F5B5B1...`), static JSON 44,080 B, baseline HTML 298,073 B (`A71EC3D0...`), summary 61,322 B (`9D80B179...`) and static baseline 274,764 B (`DA455A87...`) are identical to S8/S4. CI 3,042 B (`60DB152979FEC65E19229E878DDFF402F322E592F3F2070A4221A8E719129867`) vs S4 3,041 B only S6 label. Counts/caps unchanged: 77 fixed / 2 other, fixed array 50, 10 panel rows + capped note, 20 CI entries + capped note; Fixed 77 / New failures 0 (empty state) / Changed 77 / All 79 of 79. |
| 5 — Cucumber JSON from Cucumber-JVM | `cucumber/cucumber-jvm-examples` at `f71480fba12239cc10c8d1a87fab69cfcf31686c` (`calculator-java-junit-jupiter`) | **Pass.** No-baseline default 101,872 B (`FC69DFC1...`), summary 11,166 B (`808C41C0...`), static 81,674 B (`67BDDDF3...`), baseline-source summary 11,167 B (`B57CD001...`), baseline HTML 107,598 B (`78DC97AB...`), summary 11,934 B (`578B6BB9...`) and static baseline 83,900 B (`218C834F...`) are identical to S8/S4. CI 552 B (`1428ABFDFEE41252399FF77F928B4DEB1853233F1A38828A4808F08B85FBDCC4`) vs S4 551 B only S6 label. Counts/filter unchanged: 2 fixed / 2 other / 1 ambiguous group; Fixed 2 / New failures 0 (empty state) / Changed 2 / All 8 of 8. |

Not re-run for this check: host suites and Java/Docker hosts (pinned artifacts
reused), native Playwright HTML comparison, actual PDF/email generation and
German baseline reports. The five pinned inputs contain no S9 edge display-URI
cases, so the host rows prove ordinary real-input bytes stay unchanged; S9
canonicalize-then-redact behavior on edge fixtures is the packed-CLI privacy
probe above plus the S9 fixture/unit/e2e gate (three-engine browser matrix is
the 22.9 gate, not a host row).

**`S8` (B-069 featureless Messages) host-row check (2026-12-20, final build `1eeaa5f`).** All five
required rows ran on the final packed S8 build `tolkira-0.8.0.tgz` (797,155 B,
100 entries, SHA-256
`4811CC7BC78DC1206699AA71183116CEB07843D0A91E8EF4F64DC13C03927C98`; version
literal `0.8.0` because the 0.9.0 bump follows this slice). It was
clean-installed into a temporary tool directory (`npm install <tarball>`, 17
packages, no repo link; `--version` printed `0.8.0`). Host pins and producer
artifacts were reused unchanged from the 0.8.0 run; the host suites, Maven and
Docker were not invoked. Environment: Windows 11 Pro 10.0.26300, Node v26.15.1,
npm 10.8.2, Playwright 1.65.1 / Chromium 159.0.8154.6. On final `1eeaa5f`,
`npm run check` passed (153 test files, 2,960 passed / 58 skipped, 95.68 %
statements) and `npm run test:e2e` passed (569 passed / 10 skipped on Chromium,
Firefox and WebKit). S8 commits: Red `b8ba71f`, implementation `93c156d`, fixer
`1eeaa5f`.

All five pinned host inputs are ordinary real-feature inputs; none is a
featureless Messages stream or pickle (row 2 `out.ndjson` carries one
`gherkinDocument` with the feature `Inline screenshot evidence`, two pickles and
two test cases). Against the S4 refreshed values above, 69 host output files
were compared: 62 are byte-identical, including every no-baseline
default/static/German report and summary, shim story/group HTML and group
sidecar, baseline HTML (including the inline print CSS), baseline summary,
static baseline HTML, baseline-source summary and the row-2 derived baseline.
The only differences are the 7 baseline Markdown CI bodies, each exactly +1 B
from the intervening S6 slice (`269db2d`, design 4.6) renaming the counts row
`Duration` to `Test time`; no other line changed and no difference is caused by
S8. Chromium smoke from the S4 approach passed on every row: default, baseline
and static baseline reports load with no console/page errors or external
requests, CSP hashes and filter selections/URL state/live counts stay intact,
and there is no horizontal overflow at 1440x900, 390x844 or 320x700 at 200 %
text (document -15 px scrollbar gutter, body 0); print-media emulation kept
panel `break-inside: auto`, list rows `avoid`, hidden topbar/toolbar and no
overflow. Feature and scenario counts stay intact by byte-identity to the S4
outputs. Screenshots were captured in the temporary evidence roots and are not
committed. S7 logo hardening does not affect these no-logo runs.

| Row | Host pin | S8 result and evidence |
| --- | --- | --- |
| 1 — Seed-Test legacy JSON and compat shim | `adessoSE/Seed-Test` branch `AI-integration-prototype` at `ce2cad890bfda23f49cb9b2b47182f49df846f20` | **Pass.** No-baseline story 97,492 B (`B0CAE83B...`), group-directory 116,191 B (`F6CB0FBE...`), group-sidecar 115,210 B (`638DB62E...`), static 76,459 B (`3BDEBC19...`), summaries 3,497/4,446/4,446/3,497 B and shim story 98,075 B (`4F9A125D...`), group 116,660 B (`02F3EF24...`), sidecar 21,579 B (`F2DCD170...`) all match S4 refreshed values. Baseline HTML 103,319 B (`B27CE8B9...`), summary 4,257 B (`66DE0063...`), static baseline 78,785 B (`7923FE71...`) match S4; CI is 698 B (`451284C60E0D55CA1FE368BFEA16C05561C02FCDB245C3D165480B685D6B730F`) vs S4 697 B, only S6 `Duration` → `Test time`. Counts/filter unchanged: 1 new failure / 1 fixed / 1 added; Fixed 1 / New failures 1 / Changed 3 / All 3 of 3. |
| 2 — Cucumber legacy JSON and Messages | official `@cucumber/cucumber@13.3.0` host; `out.json` 3,302 B and `out.ndjson` 9,974 B | **Pass.** Both real-feature inputs keep default/static/German reports and 2,191 B summaries byte-identical to S4 refreshed values. Baseline HTML matches S4: existing out.json 84,531 B (`6D2719C1...`), out.ndjson 84,849 B (`EF481517...`), flipped baseline 85,209 B (`923AC906...`), flipped static 60,809 B (`F069D22B...`), summaries 2,504 / 2,973 B. CI bodies are +1 B from S6: existing 741 B (`F0BB2A12441B3126033C85A782F950B72AC93D75704EE5F2880947F6E041D3B7`) and flipped 935 B (`B57B5556318C347DA7C60F191FA01C4E0B6374E4E4C7E29120B021EB5B1A2323`). Counts/filter unchanged: existing 0 new / 0 fixed / 1 still failing / 1 other; flipped 1 new / 1 fixed; Fixed 1 / New failures 1 / Changed 2 / All 2 of 2. |
| 3 — Playwright movies-app | `debs-obrien/playwright-movies-app` at `5d2cdf08e12a454132b6c86b3f72718d257ca460` | **Pass.** No-baseline default 289,651 B (`BE45D858...`), summary 73,582 B (`FFCF5697...`), static 269,496 B (`C04CE8A3...`), baseline HTML 295,626 B (`B6E1AB40...`), summary 74,539 B (`1EC979DC...`) and static baseline 271,971 B (`24E65683...`) match S4 refreshed values. CI is 715 B (`D480B2395B87D4B26609026D4BDA1F50B790F6CC8F847C43A43E6933CEA64367`) vs S4 714 B, only S6 label change. Panel headings, counts and filter unchanged: 2 fixed / 1 not in run / 117 other / 2 ambiguous groups, Fixed 2 / New failures 0 (empty state) / Changed 2 / All 123 of 123. |
| 4 — JUnit XML | `spring-projects/spring-petclinic` at `500158f732419217507c7656904b8e6aa1bcc0d6` | **Pass.** No-baseline default 284,753 B (`1B1F4485...`), JSON 44,080 B (`77559D16...`), static HTML 264,944 B (`E9F5B5B1...`), static JSON 44,080 B, baseline HTML 298,073 B (`A71EC3D0...`), summary 61,322 B (`9D80B179...`) and static baseline 274,764 B (`DA455A87...`) match S4 refreshed values. CI is 3,042 B (`60DB152979FEC65E19229E878DDFF402F322E592F3F2070A4221A8E719129867`) vs S4 3,041 B, only S6 label change. Counts/caps unchanged: 77 fixed / 2 other, fixed array 50, 10 panel rows + capped note, 20 CI entries + capped note; Fixed 77 / New failures 0 (empty state) / Changed 77 / All 79 of 79. |
| 5 — Cucumber JSON from Cucumber-JVM | `cucumber/cucumber-jvm-examples` at `f71480fba12239cc10c8d1a87fab69cfcf31686c` (`calculator-java-junit-jupiter`) | **Pass.** No-baseline default 101,872 B (`FC69DFC1...`), summary 11,166 B (`808C41C0...`), static 81,674 B (`67BDDDF3...`), baseline-source summary 11,167 B (`B57CD001...`), baseline HTML 107,598 B (`78DC97AB...`), summary 11,934 B (`578B6BB9...`) and static baseline 83,900 B (`218C834F...`) match S4 refreshed values. CI is 552 B (`1428ABFDFEE41252399FF77F928B4DEB1853233F1A38828A4808F08B85FBDCC4`) vs S4 551 B, only S6 label change. Counts/filter unchanged: 2 fixed / 2 other / 1 ambiguous group, Fixed 2 / New failures 0 (empty state) / Changed 2 / All 8 of 8. |

Not re-run for this check: host suites and Java/Docker hosts (pinned artifacts
reused), native Playwright HTML comparison, actual PDF/email generation and
German baseline reports. Featureless-specific HTML/summary/static/baseline,
German and 320 px/200 % browser coverage is the fixture/e2e suite
(`test/e2e/featureless.spec.ts` and the S8 unit/CLI tests) on the green gate.
Old featureless baselines with `feature: ""` and old baselines with a missing,
empty or whitespace-only real-feature name remain documented for re-baselining
with 0.9.0; email baseline depth remains deferred per design 4.4.

**`S8` second-round fixer addendum (2026-12-20, final code `2173cd4`).** The
second-round review fixes on `2173cd4` changed `featureNameFor` to use the
shared `displayUri(uri)`/`Feature` fallback for real features with a missing,
empty or whitespace-only name (model feature heading, detail meta, summary and
baseline identity), suppressed a triage tooltip identical to the feature name,
and tightened the S8 docs pins. A fresh packed `tolkira-0.8.0.tgz` built from
that code was clean-installed into a temporary tool directory and the same five
pinned host rows were re-run with the reused host inputs. All five rows passed
their recorded checks (`ROW 1 OK` through `ROW 5 OK`); all 69 host output files
are byte-identical to the recorded `1eeaa5f` S8 outputs, so the S4 comparison
above is unchanged (62 byte-identical and the 7 baseline Markdown CI bodies
differ only by S6's `Duration` -> `Test time` label) and the no-logo Chromium
smoke result still applies. The default report hash `d941cd76...` is
unchanged. All five host inputs are named real-feature runs with no triage
tooltip equal to the feature name; browser smoke was not rerun for this
addendum because the HTML bytes are identical (the three-engine e2e gate covers
the changed report code).

**`S8` third-round fixer addendum (2026-12-20, final code `7f65b6b`).** The
third-round fixes on `7f65b6b` changed real-feature fallback URI resolution for
nameless real features to use the feature document URI for every row (mixed-URI
and duplicate-scenario-id pickles agree across heading, detail meta, summary
and baseline identity), made whitespace-only scenario names emit the rendered
localized fallback in inline failure-copy metadata, corrected both S8 delta
specs and the docs guard, extended the hostile fixture to pin >2,000-character
synthetic feature-name retention, and aligned migration notes, GLOSSARY,
proposal and tasks wording for blank-named real-feature baselines and
precedence. A fresh packed `tolkira-0.8.0.tgz` built from `7f65b6b` (799,418 B,
100 entries, SHA-256
`C8AEB322EA69089BE2A0F413B14F3ACD4B7CAC0D6FBB726EC8847384C5397DCF`) was
clean-installed into a temporary tool directory (17 packages, no repo link)
and the same five pinned host rows were re-run with the reused host inputs. All
five rows passed their recorded checks (`ROW 1 OK` through `ROW 5 OK`); all 69
host output files are byte-identical to the `1eeaa5f` outputs, so the S4
comparison above is unchanged (62 byte-identical and the 7 baseline Markdown CI
bodies differ only by S6's `Duration` -> `Test time` label) and the no-logo
Chromium smoke result still applies. The default report hash
`d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701` is unchanged.
All five host inputs are named real-feature runs, not malformed blank-name or
mixed-URI duplicates; browser smoke was not rerun for this addendum because the
HTML bytes are identical (the three-engine e2e gate covers the changed report
code, including the whitespace-only copy fallback).

**`S8` fourth-round fixer note (2026-12-20, final fixer commit `560db59`;
production code last changed in `7f65b6b`).** The fourth-round fixes on
`560db59` changed docs, the `report-rendering` delta spec, the docs-guard test
(`test/featureless-messages-docs-s8.test.ts`) and tests/e2e (no `src/`
change). The evidence-only `0f8f040` commit then changed docs and added 11
guard assertions (23 added test lines) to that docs-guard test; the docs test
was re-run afterward.
The default report hash
`d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701`, bundle bytes
and build pins are unchanged; the packed `tolkira-0.8.0.tgz` and all five
host-row results from `7f65b6b` remain valid and were not re-run.

**`S8` fifth-round fixer note (2026-12-20, fixer `6516e03`,
docs/spec/test-only).** The fifth-round fixes on `6516e03` changed only docs,
the `report-rendering` delta spec and tests (no `src/` change; production code
unchanged since `7f65b6b`): the `Named real feature byte exceptions` scenario
now covers an empty or whitespace-only scenario name and the documented
localized fallback (scenario row, incident panel, triage links, search and
inline copy metadata), the docs guard pins the new wording, and the
fourth-round note records that `560db59` changed docs, the `report-rendering`
delta spec, the docs-guard test and tests/e2e while `0f8f040` was evidence-only
docs plus guard pins with the docs test re-run afterward. Gate on `6516e03`:
`npm run check` green (153 files / 2,967 passed / 58 skipped, 95.68 %
statements), `openspec validate ci-gate-agent-model --strict` and `npm run
hygiene` green; the docs-guard test was re-run after the evidence update. The
default report hash
`d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701`, bundle bytes
and build pins are unchanged; the packed `tolkira-0.8.0.tgz` and all five
host-row results from `7f65b6b` remain valid and were not re-run.

**`S8` sixth-round fixer note (2026-12-20, fixer `1c2fefb`, docs-only).** The
sixth-round fix on `1c2fefb` corrected the fourth-round guard-assertion count
wording in this file and `red-run-s8.md` (`0f8f040` added 11 guard assertions
across 23 added test lines, not 23 guard assertions) with docs-only changes
(no `src/` change; production code unchanged since `7f65b6b`). Gate on
`1c2fefb`: `npm run check` green (153 files / 2,967 passed / 58 skipped,
95.68 % statements), `openspec validate ci-gate-agent-model --strict` and
`npm run hygiene` green; the docs-guard test was re-run after the evidence
update. The default report hash
`d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701`, bundle bytes
and build pins are unchanged; the packed `tolkira-0.8.0.tgz` and all five
host-row results from `7f65b6b` remain valid and were not re-run.

**`S4` (0.9.0 pre-release) host-row check (2026-12-20, final build `8a9a05e`).** All five
required rows ran on the final packed S4 build `tolkira-0.8.0.tgz` (779,434 B,
100 entries, SHA-256
`5E35519C95F432DD77CE1BFC618BA2FC7B564EA89A0711BCD5BE5A6906DAA56A`; the
version literal is `0.8.0` because the 0.9.0 bump follows this slice). This
refreshes the `1c0800c` record after `ce384e2` added the baseline print
fragmentation rules and `8a9a05e` raised the 0.9.0 bundle ceiling. It was
clean-installed into a temporary tool directory (`npm install <tarball>`, 17
packages, no repo link; `--version` printed `0.8.0`). Host pins and producer
artifacts were reused unchanged from the 0.8.0 run; the host suites, Maven and
Docker were not invoked. Environment: Windows 11 Pro 10.0.26300, Node v26.15.1,
npm 10.8.2, Playwright 1.65.1 / Chromium 159.0.8154.6. On `8a9a05e`,
`npm run check` passed (139 test files, 2,750 passed / 47 skipped, 95.57 %
statements) and `npm run test:e2e` passed (560 passed / 10 skipped on Chromium,
Firefox and WebKit). S4 commits: Red `6401a72` (38 tests: 30 failed, 8 passed;
Chromium e2e 9 failed, 1 passed), implementation `d4b37e6`, fixer `1c0800c`,
follow-up fixer `ce384e2` (baseline print fragmentation rules and docs pins)
and budget `8a9a05e`; the S4 fixers resolved review findings A-D and the
follow-up findings. Asset sizes on the final build: `CLIENT_SCRIPT` 15,812 B
(under 16,000 B, SHA-256
`3dbc7eba926ebb4201d1953ad050be8afa6ca9f50ee3eec8377411ee3020e75b`,
unchanged), `REPORT_CSS` 45,310 B (SHA-256
`576d69fcac62a669bdacefddca8ac6dec974098d907a7d04254b8429e411cea0`,
unchanged), `BASELINE_CSS` 1,350 B (SHA-256
`adb8640706d16395ca56e66faf561ca3e706e51176051cc88c703753568062d1`,
print rules added) + `BASELINE_SCRIPT` 3,133 B = 4,483 B (ceilings
6,000/6,000/12,000 B); bundles `dist/cli.js` 447,595 B (ceiling 456,898,
user-approved +8 % in `8a9a05e`) and `dist/index.js` 385,009 B (ceiling
400,259). Baseline HTML and static baseline HTML are 83 B larger than the
`1c0800c` run because the print CSS is inline; their hashes changed, while
baseline summaries, CI Markdown and every no-baseline output keep the same
bytes.

Every no-baseline output tested is byte-identical (size and SHA-256) to its
pinned 0.8.0 artifact: row 1 story/group-directory/group-sidecar/static reports
and summaries plus shim story/group HTML and group sidecar; row 2 default,
static and German reports and 2,191 B summaries for both `out.json` and
`out.ndjson`; row 3 default/static HTML and default summary; row 4 default and
static HTML plus 44,080 B JSON; row 5 default/static HTML, default summary and
the baseline-source summary. Baseline-present summaries keep schema 2 and
baseline key order `status`, `counts`, `newFailures`, `fixed`, `notInThisRun`;
arrays obey the 50-entry cap (row 4: 50 entries for 77 counted fixed). HTML
panels show the localized headings/lists capped at 10 with the honest no-JS
`--json` note, the baseline-only CSS/script and the `All / New failures / Fixed
/ Changed` control. Markdown CI keeps the `Baseline:` line and adds sections
only for non-empty lists (row 4 caps at 20 and states `30 more fixed scenarios
are in the JSON summary of 77 (up to 50); 27 are only counted`). Static baseline
reports have 0 scripts, no toolbar/control, every row visible and the panel
lists intact. CSP integrity passed on every baseline scripted and static report
(all inline JS hashes present in `script-src`; static `script-src 'none'`;
`default-src 'none'`, `connect-src 'none'`, `object-src 'none'`, `base-uri
'none'`, `form-action 'none'`), with one `<main>`, zero console/page errors or
external requests, and no horizontal overflow at 1440x900, 390x844 and 320x700
at 200 % text (document overflow -15 px scrollbar gutter, body 0). The inline
`@media print{.baselinePanel{break-inside:auto}.baselineList li{break-inside:avoid}}`
rules are present in every baseline HTML and static baseline HTML; Chromium
print-media emulation on each baseline report showed panel `break-inside: auto`,
list rows `break-inside: avoid`, hidden topbar/toolbar (`display: none`) and no
horizontal overflow (document -15 px, body 0). Chromium smoke selected Fixed,
New failures, Changed and All on each row: visible row counts, live `N of M
scenarios visible` text, `?change=...` URL state and the All reset matched the
summary/baseline counts; the empty-state copy appeared for empty New failures
(rows 3-5); the baseline panel stayed visible. Screenshots were captured in the
temporary evidence roots and are not committed.

| Row | Host pin | S4 result and evidence |
| --- | --- | --- |
| 1 — Seed-Test legacy JSON and compat shim | `adessoSE/Seed-Test` branch `AI-integration-prototype` at `ce2cad890bfda23f49cb9b2b47182f49df846f20` | **Pass.** No-baseline story 97,492 B (`B0CAE83B...`), group-directory 116,191 B (`F6CB0FBE...`), group-sidecar 115,210 B (`638DB62E...`), static 76,459 B (`3BDEBC19...`) and summaries 3,497/4,446/4,446/3,497 B; shim story 98,075 B (`4F9A125D...`), group 116,660 B (`02F3EF24...`), group sidecar 21,579 B (`F2DCD170...`) byte-identical. Existing host `baseline.json` (3 scenarios: 1 new failure, 1 fixed, 1 added; arrays 1/1): baseline HTML 103,319 B (`B27CE8B999D8BCFC9A888CB0E578397E611486C0EBE9E63E59766BF5493DFD41`), summary 4,257 B (`66DE0063...`), CI 697 B (`177AE270...`, `### New failures` + `### Fixed`), static baseline 78,785 B (`7923FE712A57E81A0A12ABAEC91E55A308035479D01D589D85FFD98C57DEF0EB`). Filter: Fixed 1 / New failures 1 / Changed 3 / All 3 of 3. |
| 2 — Cucumber legacy JSON and Messages | official `@cucumber/cucumber@13.3.0` host; `out.json` 3,302 B and `out.ndjson` 9,974 B | **Pass.** No-baseline default/static/German reports and 2,191 B summaries for both inputs byte-identical (default 79,318/79,636 B `4460CD42...`/`03176F79...`, static 58,418/58,736 B `8CA9649F...`/`52EC26C9...`, German 81,202/81,545 B `499AE55C...`/`24811A62...`). Reused old-summary `aux/baseline.json` on both inputs (0 new / 0 fixed / 1 still failing / 1 other, empty arrays): out.json baseline HTML 84,531 B (`6D2719C1CA8701F0F11BCB59C99E2C07219D9F2A2CDBB5E18BDAA6F65AAC566C`), summary 2,504 B (`53B92054...`), CI 740 B (`CE37980C...`); out.ndjson HTML 84,849 B (`EF481517876C91A99894ACE073ACBFA157D7BCE58B166173B0801853ECFE1FB0`), same summary/CI hashes. Derived flipped baseline from the out.json summary (statuses flipped, counts recomputed; 1 new / 1 fixed, arrays 1/1): HTML 85,209 B (`923AC9067B79B411346BF7BFC7DD0DBB7FF0E39060815857C8AEB82EAB893041`), summary 2,973 B (`7D7DC855...`), CI 934 B (`91B4CCFC...`, both sections), static 60,809 B (`F069D22B8EDD7CD850FD6673F38ECDC9A9E92D775DA012CD7D39ACA7B7B23D9D`). Filter: Fixed 1 / New failures 1 / Changed 2 / All 2 of 2. |
| 3 — Playwright movies-app | `debs-obrien/playwright-movies-app` at `5d2cdf08e12a454132b6c86b3f72718d257ca460` | **Pass.** No-baseline default 289,651 B (`BE45D858...`), default summary 73,582 B (`FFCF5697...`), static 269,496 B (`C04CE8A3...`) byte-identical. Reused `report-check/baseline.json` (0 new / 2 fixed / 0 still failing / 1 not in this run / 117 other / 2 ambiguous groups; fixed array 2): baseline HTML 295,626 B (`B6E1AB40369633BC9706880F907AEBF7DD8B2A759109FC92F6CFBBCD6271A083`), summary 74,539 B (`1EC979DC...`), CI 714 B (`8A5C01AA...`, `### Fixed` only, no `### New failures`), static baseline 271,971 B (`24E6568350107C5BECF7C7F4F905700C34E51E617702B1D285663AFB4C3549AD`). Panel headings Fixed + Not in this run. Filter: Fixed 2 / New failures 0 (empty state) / Changed 2 / All 123 of 123. |
| 4 — JUnit XML | `spring-projects/spring-petclinic` at `500158f732419217507c7656904b8e6aa1bcc0d6` | **Pass.** No-baseline default 284,753 B (`1B1F4485...`), JSON 44,080 B (`77559D16...`), static HTML 264,944 B (`E9F5B5B1...`), static JSON 44,080 B byte-identical. Reused `proj/reports/baseline.json` (0 new / 77 fixed / 0 still failing / 2 other; fixed array capped at 50): baseline HTML 298,073 B (`A71EC3D0624B5F51C8FB73139AC6580DE31BA4A906DFFECABCC9D790E2157D76`) with 10 panel rows and `40 more scenarios are in the JSON summary of 77 (up to 50); 27 are only counted. Use --json.`, summary 61,322 B (`9D80B179...`), CI 3,041 B (`BC2BC7F3...`) with 20 entries and `30 more fixed scenarios ... 27 are only counted`, static baseline 274,764 B (`DA455A87C27AEA7320457D8911BF515D82B3D5503870A18C1685603292A450B0`). Filter: Fixed 77 / New failures 0 (empty state) / Changed 77 / All 79 of 79. |
| 5 — Cucumber JSON from Cucumber-JVM | `cucumber/cucumber-jvm-examples` at `f71480fba12239cc10c8d1a87fab69cfcf31686c` (`calculator-java-junit-jupiter`) | **Pass.** No-baseline default 101,872 B (`FC69DFC1...`), summary 11,166 B (`808C41C0...`), static 81,674 B (`67BDDDF3...`), baseline-source summary 11,167 B (`B57CD001...`) byte-identical. Reused `reports/baseline.json` (summary of `input/baseline-source.json`: 0 new / 2 fixed / 0 still failing / 2 other / 1 ambiguous group; fixed array 2): baseline HTML 107,598 B (`78DC97AB6E021A8CF6678C9B52004CC9F0ADCC825B87B56482B544C3B1897649`), summary 11,934 B (`578B6BB9...`), CI 551 B (`529B134F...`, `### Fixed` only), static baseline 83,900 B (`218C834F1C46AA533B358B038C36CCED8114DBB433160D8BB5488950D986BF22`). Filter: Fixed 2 / New failures 0 (empty state) / Changed 2 / All 8 of 8. |

Not re-run for this check: host suites and Java/Docker hosts (pinned artifacts
reused), native Playwright HTML comparison, actual PDF/email generation and
German baseline reports (the fixture/e2e gate covers baseline filter semantics,
URL state, keyboard/focus, print, static, German and 320 px/200 % at 560 passed
/ 10 skipped; host print was checked by Chromium print-media emulation). Email
baseline depth remains deferred per design 4.4; no automatic baseline writer,
scenario history store or background cache was added.

**`S7` (0.9.0 pre-release) logo/report host smoke (2026-12-20).** Required
rows 1 and 2 were re-checked on the packed final S7 fixer tree (base
`1b85718`; `tolkira-0.8.0.tgz` 791,045 B, 100 entries, SHA-256
`A4646C3D56E5FCC2A0B9D85A24E293DAA755E3F1C7539D6801E56CE7EA16711E`; the
version literal is `0.8.0` because the 0.9.0 bump follows in S20). It was
clean-installed into a temporary tool directory (`npm install <tarball>`, 17
packages, no repo link; `--version` printed `0.8.0`). Host pins and producer
artifacts were reused unchanged from the 0.8.0/S4 evidence roots; the host
suites, Maven and Docker were not invoked. Environment: Windows 11 Pro
10.0.26300, Node v26.15.1, npm 10.8.2. Inputs: row 1 Seed-Test pin `ce2cad8`
story artifact and group-mode directory; row 2 `@cucumber/cucumber@13.3.0`
`out.json` 3,302 B and `out.ndjson` 9,974 B. No-logo reports remain
byte-identical to the pinned S4 artifacts: row 1 story 97,492 B
(`B0CAE83B...`) and group-directory 116,191 B (`F6CB0FBE...`); row 2
`out.json` 79,318 B (`4460CD42...`) and `out.ndjson` 79,636 B
(`03176F79...`). With a valid PNG logo (`--logo`) row 1 story is 97,638 B
(`35031743...`), row 1 group-directory 116,337 B (`8D015AE4...`) and row 2
`out.json` 79,464 B (`4220111D...`); with a valid SVG logo (UTF-8 BOM, XML
declaration, DOCTYPE, comment, `<svg>`) row 1 story is 97,898 B
(`813642DB...`) and row 2 `out.ndjson` 80,042 B (`79130C84...`). Every logo
run exited 0 with empty stderr and embedded the exact unchanged
`data:image/...;base64,...` URI (114 B PNG / 374 B SVG data URI) in the report
logo image. Invalid logos on the row 1 input all exited 2 with empty stdout
and no output file: one-byte-over-2 MB (size error), directory named
`.png` (`Logo is not a regular file.`), missing path (`ENOENT`), mismatched PNG
magic and a hostile nested-comment SVG prefix (`Logo content does not match
the ".svg" extension.`). POSIX-only FIFO/device/symlink-swap rows were not
runnable on this Windows host; they are covered by the S7 tests that run
on POSIX CI. No report-shell, print, PDF or email bytes changed, so no browser
e2e run was required beyond the S7 unit/doc gate; the logo report pin
`fdd6b83c...` (1x1 PNG fixture), default report hash `d941cd76...` and final
gate (150 files / 2,927 passed / 58 skipped, 95.64% statements) stay green.

**`0.8.0` release run (2026-12-19, `3dd1895`).** All five required rows were
re-rendered and checked on the packed release tarball `tolkira-0.8.0.tgz`
(736,311 B, 100 entries, SHA-256
`135650B3402C9A9C69471C850B47BCE0436346A645422A66CD7C0569DCA55D13`); every row
was a clean install (`npm install <tarball>`, 17 packages, no repo link) and
`--version` printed `0.8.0`. Windows 11 Pro 10.0.26300.10251 (CIM caption and
version 10.0.26300), Node v26.15.1, npm 10.8.2, Playwright 1.65.1 / Chromium
159.0.8154.6 for the report checks (the Playwright host checks used the reused
host's Playwright 1.62.1 / Chromium 151.0.7922.34); JDK and Maven were not
invoked because the Java host suites were reused. Screenshots at 1440x900,
390x844 and 320 px at 200 % text were captured in the temporary evidence roots
and are not committed. The five host suites and their producer artifacts were
reused from the `0.7.1` run: the hosts are pinned and unchanged, so only the
Tolkira re-render and the browser/content checks ran again. Every default,
static, German and baseline report is byte-identical to the `0.7.1` run, and
every summary and the generated baseline CI Markdown are unchanged; a run
manifest differs only in `tool.version` (`0.7.1` -> `0.8.0`), and the
history reports and sidecars move only with their run ids and timestamps
(normalized bytes equal). That is the expected result for the three documented
exceptions and the release prep: no host-visible report byte changed.

- **Seed-Test** `ce2cad8` (AI branch): host suite `tsc -b` and
  `report.service.spec.ts` 35/35 reused. Story: 1 feature / 3 scenarios
  (2 passed, 1 failed) / 12 step rows / 1 attachment 5,234 B, report 97,492 B
  (SHA-256 `B0CAE83BFD280E21EC70C0D956D74A435595744FFC184EEF6115A63616C66C92`);
  group: 2 features / 4 scenarios (3 passed, 1 failed) / 16 step rows /
  2 attachments 10,468 B, report 115,210 B via sidecar
  (`638DB62E217880B48D2625688FD594F86E50D3CD69119BA7095E63A153645BC4`) and
  116,191 B via directory
  (`F6CB0FBE14548982F931206DA04CFD0B2BEA6F284A84B17996252DA4A0DA86C4`); shim
  story 98,075 B, group 116,660 B, group sidecar 21,579 B
  (`F2DCD170BD40F69F028AD33D94E372DF91B4B22F6BC75954DE66B30E39EFF05B`)
  against the old reporter's 21,580 B. Static 76,459 B
  (`3BDEBC19758E7F948BBD893B5D8D83ADCF2E31EE0C8A2F8A46603A708CA8ED9E`);
  baseline 99,074 B
  (`3750558CDC661BC8676C7E94A04EA492A85279E03AEBA8041202D77A2364FA4B`;
  1 new failure, 1 fixed; baseline summary 3,818 B, baseline file 2,963 B);
  history 97,519 / 101,290 / 101,672 B, three newest-first runs, sidecar
  2,510 B. `--json` summaries 3,497 B (story/static/history) and 4,446 B
  (group) byte-identical to `0.7.1`. 11 browser checks: exactly one `<main>`,
  overflow −15 px (scrollbar gutter), 0 console/page errors, 0 http(s)
  requests, search 3→1→3, inline PNGs loaded. Limits: per-story JSON synthetic
  (no live backend/MongoDB), native old HTML compared by content counts only.
- **Cucumber-js host** `@cucumber/cucumber@13.3.0`: `out.json` 3,302 B and
  `out.ndjson` 9,974 B, 1 feature / 2 scenarios (1 passed, 1 failed) / 5 steps
  / 2 attachments 140 B. Legacy JSON reports: 79,318 default
  (`4460CD4238ED6C0EF745CD26224D74EB06E7910957D6C668E35B21DA72B9243D`), 58,418
  static (`8CA9649F183D28F5B7C22EF5F3C17C768606E1AB2132D20BF1CCB3D042798052`),
  81,202 German, 80,711 baseline, 83,031 history; Messages: 79,636
  (`03176F79DF57F9B3AF3871C490DDACB907FAC6D30A6CA430C8023E97C2E69B21`), 58,736
  (`52EC26C9B7C89B3CBB1A6C9F4B1343B24F79A2EF064CFFB31C848A7BAC92A479`), 81,545,
  81,029, 83,349. Both summaries are 2,191 B
  (`D0DC05EAB64977110303130CC2DB370650AD25D0C878F785B6906B93D28EA306`) and
  byte-identical; the baseline summary is 2,464 B with 0 new / 0 fixed /
  1 still failing / 1 other, the history sidecar 1,655 B / 2 runs. 30 browser
  combinations (2 inputs × 5 forms × 3 viewports): one `<main>`, max overflow
  −15 px, zero console/page/http errors; row link 83.23×28 px at 1440/390 and
  164.47×56 px at 320/200 %; static 0 scripts/0 tab roles/0 closed details;
  notice one scripted comment, none static. Manifest spot check against the
  `0.7.1`-literal package on `out.json` differs only in `tool.version`.
- **Playwright movies-app** `5d2cdf0`, host Playwright 1.62.1 / Chromium 151:
  full suite 123 tests (121 passed, 2 skipped, 0 failed/flaky/retries), 113
  explicit steps, 5 host attachments / 161 B of which one has an empty body, so
  Tolkira renders 4 / 161 B. Tolkira: 3 features / 123 scenarios / 121 passed /
  2 skipped / 236 step rows, 123/123 scenario source lines match
  `spec.file:spec.line`, 0 retries. Reports: 289,651 default
  (`BE45D85895CC97A3C6A45FCFE67870118C4394E832EB185FA3B2758A0094AD77`), 269,496
  static (`C04CE8A3AEF6BFBB7D0240ED1A45F1048AD3A78690C0CAA00408B51E196CE7B4`,
  recorded `--title "Playwright movies app"`), 291,417 baseline
  (`7FEB66FEB920605B451782AB15A8E3191A49B0036A5D81F632E4A415EEFE5C0C`),
  history 289,651 / 293,365 / 293,729 B (run 3
  `26D84D27D49B52325514D3385B4CB07013281BB644D65BE195DF9E21F399DAB0`);
  summary 73,582 B, baseline summary 74,081 B, baseline CI Markdown 581 B
  (`05AC9D7B44BBB9B820A5436CD3E7CD2E6B7DC8D149E0E7B80140A8F6D435EE89`),
  history sidecar 2,487 B. Baseline 0 new / 2 fixed / 0 still failing /
  1 not in run / 2 ambiguous groups; Trends 3 rows; tag panel 6 rows.
  1440/390/320 at 200 % and print clean, one `<main>`, no overflow, 0
  console/page errors and 0 external requests; static has 0 scripts and 131/131
  details open. 17 screenshots. Native Playwright HTML not compared; print
  checked by media emulation.
- **Spring PetClinic** `500158f`: full `mvn -B test` with Docker disabled
  (`DOCKER_HOST=tcp://127.0.0.1:1`) reused: BUILD SUCCESS, 18 XMLs / 938,743 B,
  79 tests / 77 passed / 2 skipped / 0 failed; the zero-test
  `PostgresIntegrationTests` document is present. Tolkira: 20 features / 79
  scenarios (77 passed, 2 skipped) / 79 step rows, 28 attachments / 69,184 B,
  all 79 scenario names match, `PostgresIntegrationTests` appears in neither
  JSON nor HTML. Reports: 284,753 default
  (`1B1F4485FF577264C7712BCC8F5FD8AD452CA1B4C721E121064B0F19C1B62EB4`), 264,944
  static (`E9F5B5B168F6F7B12DC57EC511D5384A2A5353FDEB43FEC18FB3792BA925C663`),
  290,459 baseline
  (`4978E59EE317A25A842E2F544B36D2D3809FC2D8DCB8EDF2152E433248AB0ABE`),
  288,917 history
  (`DE47B6A251FB50AAE54BEDD7B9E98268EE7AC20DBD21BEAE8191EA9CD53CC028`); the
  JSON is 44,080 B
  (`77559D167E158ACC11D26B5575C346502935D79971F1A2C53FA19D9290DDFB2B`) in
  every form; baseline summary 46,246 B; baseline 77 fixed / 0 new /
  0 still failing / 2 other; history 3 runs, sidecar 2,525 B, plus Trends.
  8 browser cases: one `<main>`, max overflow −15 px, zero console/page errors
  and external requests, static 0 scripts/0 closed details, baseline panel
  present, rows 20/79/77/2. The XML and attachment bytes are the reused
  `0.7.1` artifact; their former deltas against 0.6.0 were run-specific
  absolute paths and timestamps.
- **Cucumber-JVM examples** `f71480f`, `calculator-java-junit-jupiter` with a
  temp-only `cucumber.properties` adding `json:target/cucumber.json` (14,774 B)
  reused: 8/8 scenarios passed; 30 scenario + 6 background + 18 hooks = 54
  results. Tolkira: 36 step rows + 18 hooks + 18 text attachments / 498 B;
  summary 3 features / 8/8 scenarios / 54/54 steps, 11,166 B (SHA-256
  `808C41C04C084A52D22ACFC7F2DBB335FBF803783359E942FA61668ECDBCE212`);
  baseline current summary 11,456 B. Reports: 101,872 default
  (`FC69DFC1CC135A4D35FBC4E7B22E9749683CEAA7B88DA79824C7DB1C4774BA13`), 81,674
  static (`67BDDDF3CB9D9DF89243C0F170B205C4C282D5E2B969B18889C12C4CC0D6C540`),
  103,410 baseline
  (`D34C26A4BB25D1763BBAF8F982542C8B1DAF43C24D67AD2E2E411CCD503B61F2`),
  105,985 three-run history
  (`9E9A65F1CB7B973705DE0F7798B3C11C69CCD64B720E5A8DAE48EFA929BF5881`).
  Static: one `<main>`, no `<script>`, 37/37 details open; baseline 0 new /
  2 fixed / 0 still failing / 2 other plus one ambiguous legacy-JSON group;
  Trends 3 rows; history sidecar 2,495 B. 1440x900 and 390x844: no overflow,
  console/page errors or external requests; search "Shopping" leaves 1 of 8
  scenarios. 10 screenshots. Chromium only; print/PDF/email not re-run for
  this row.

**`B-058` attachment-roots host re-check (2026-12-18, packed 0.7.1 working
tree).** Required rows 1 and 3 were checked on the packed package built from the
`2026-12-17-attachment-roots` implementation (`tolkira-0.7.1.tgz`, 729,453 B,
99 entries, SHA-256
`BC00919968536E780C3053A4B4B719FD32E51248EA884315461E48C7E72D6D4E`, version
literal `0.7.1`; `src/cli/logo.ts` untouched). Clean install
`npm install <tarball>` in a temporary tool directory (17 packages, no repo
link). Environment: Windows 11 Pro 10.0.26300, Node 26.15.1, npm 10.8.2.

| Row | Host pin | Result |
| --- | --- | --- |
| 1 — Seed-Test compat shim and legacy JSON | `adessoSE/Seed-Test` branch `AI-integration-prototype` at `ce2cad890bfda23f49cb9b2c47182f49df846f20` | **Pass.** Pinned host clone and artifacts reused from the 0.7.1 run; default story report 97,492 B and group-directory report 116,191 B are byte-identical (SHA-256 and JSON stdout) to the previous installed 0.7.1 package on the same inputs. Compat shim legacy story report, warnings and group sidecar bytes match with and without a valid `attachmentRoots`; invalid roots reject with an `attachmentRoots` error before input read. |
| 3 — Playwright movies-app | `debs-obrien/playwright-movies-app` at `5d2cdf08e12a454132b6c86b3f72718d257ca460` | **Pass.** Pinned host artifact (`playwright.json`, 234,816 B) reused from the 0.7.1 run; default report 289,651 B and `--static --title "Playwright movies app"` report 269,496 B are byte-identical (SHA-256; default JSON stdout identical) to the previous installed 0.7.1 package on the same input. |

Local explicit-root probe (same packed install): a synthetic Playwright JSON
referenced one allowed-root file, one input-folder file, one outside file and
one inline body. `--attachment-root <allowed> --out report.html --json` exited
0, embedded only the allowed file and inline body (summary schema 2,
`attachments` total 2 / 51 B), skipped the other two path attachments with the
existing count-only stderr warning, rendered `2 path attachments were skipped.`
with the `outside` reason, kept the configured root path out of HTML, stdout
and stderr, and kept `--capabilities` at 1,318 B without `--attachment-root`.

The host suites and browser checks were not re-run for this change: the host
clones and pinned artifacts are unchanged, no report-module, report
shell/CSS/markup or client asset changed, and default host report bytes are
identical to the previous installed package. The review-fix commit `bc20370`
(after this re-check) reverted the report-model change and restored the
3-entry skip-diagnostics cap; no report-module or default-path byte changed
(`git diff 5669c5a..bc20370 -- src/report/` empty), so the recorded tarball
hash is the `9ccc62c` working-tree package. The next release still reruns the
full required matrix and browser checks.

**`B-056` large-report performance exception (2026-12-19, built from
`1aac2c9`; review-fix `c40431e`).** This change touches the internal
renderer/output seam (`src/render/chunks.ts`, `src/render/*`, `src/output.ts`,
`src/run.ts`, `src/cli/execute.ts`) but is constrained to byte-identical
report output for every existing host input and leaves the input adapters,
print/PDF/email and compatibility shim unchanged. The relevant real-host rows
were therefore not re-run; the next release reruns all five required rows.
Substitute evidence: identical report SHA-256 on the 5,000/10,000 benchmark
fixtures against the pre-change build (`0f7e1b63…88fe72`, `ed8ac585…b3355e`,
`d74eccb2…ca731f`, `8d4044dc…0457890`), all
`test/render-characterization.test.ts` hashes (including summary minus-example
and two-run Trends) and both goldens unchanged, CLI/API/stream
byte-equivalence tests (45 red tests green with 77 regression pins green,
including the review-fix writer hardening tests), `npm run check` (typecheck,
lint, knip, format, build, coverage; 123 files / 2,482 passed / 47 skipped),
`npm run hygiene`, `npm run package:check` (100 entries), and the full
three-engine `npm run test:e2e` browser gate (518 passed / 10 skipped across
320/390/768/1024/1440 px plus 320 px at 200 % text zoom). `dist/index.d.ts`,
capabilities/help/version and package runtime dependencies are unchanged;
bundle deltas stay inside the 2 % stop (`dist/index.js` +0.568 %,
`dist/cli.js` +1.082 %, `dist/compat/cucumber-html-reporter.js` +0.144 %).
Evidence, baseline provenance (protocol `d7e3f11`, fixed-harness re-capture
`eee6e6d`) and benchmark tables: `docs/research/performance-2026-12.md`.

**`B-072` tsdown build-only exception (2026-12-19, packed 0.7.1 working
tree).** This change replaces only the JavaScript package build with tsdown
0.23.10 and keeps declarations, tarball entries, report bytes, input adapters,
report shell, print/PDF/email and compatibility shim source unchanged. The five
host rows were not re-run; the next release reruns all five. Substitute
evidence: 74 declarations byte-identical (manifest `29f165e7...`, public hashes
`24f07109...`, `cfc76693...`, `eaf9f492...`), packed tarball 100 entries
(81 `dist`), built CLI report for `test/fixtures/legacy/happy.json` with title
`Characterization` SHA-256 `d941cd76...`, all eleven characterization hashes
and both goldens unchanged, `npm run check` (124 files / 2,504 passed /
47 skipped), `npm run hygiene`, `npm run package:check` (publint --strict and
attw pass), `npm run test:e2e` (518 passed / 10 skipped on Chromium, Firefox
and WebKit), and the packed-tarball smoke (installed bin `--help`, report
SHA-256 `1a7d1e48...`). Host: Windows 11 Pro 10.0.26300, Node v26.15.1,
npm 10.8.2. Implementation: migration commit `509b69b` in
`2026-12-19-tsdown-build`.

**`0.7.1` release run (2026-11-30, `3c7f654`).** All five required rows were
re-rendered and checked on the packed release tarball `tolkira-0.7.1.tgz` (719,801 B, 99 entries, SHA-256
`8C72F42EF7921C14552D05CA649484175C404C99BF750F18E9C90E9A054194F4`); every row
was a clean install and `--version` printed `0.7.1`. The tarball was packed from
`5846fc9`; the later `3c7f654` commit re-pins version-bearing test hashes and
does not touch `src/` or the packaged docs. Windows 11 Pro 10.0.26300, Node 26.13.1,
npm 10.8.2, JDK 21.0.9 (Temurin) and Maven 3.9.9 for the two Java hosts (the
system has only JRE 25 and no Maven), Docker daemon not running, Playwright
1.65.1 / Chromium 159.0.8154.6 for the report checks (the Playwright host used
its own 1.62.1 / Chromium 151.0.7922.34). Screenshots at 1440x900, 390x844 and
320 px at 200 % text were captured in the temporary evidence roots and are not
committed. The five host suites and their producer artifacts were reused from
the `0.7.0` release run: the hosts are pinned and unchanged, so only the Tolkira
re-render and the browser/content checks ran again. Every default, static,
German and baseline report is byte-identical to the `0.7.0` run, and every
summary and the generated baseline CI Markdown are unchanged; the manifest
moves only with `tool.version`, and the history reports move only with their run
ids and timestamps. That is
the expected result for the four internal seams and the three fixes: `en`/`de`
keep the same layout block, and the B-065 / B-089 guards change no report byte.

- **Seed-Test** `ce2cad8` (AI branch): host suite `tsc -b` and
  `report.service.spec.ts` 35/35 reused. Story: 1 feature / 3 scenarios
  (2 passed, 1 failed) / 12 step rows / 1 attachment 5,234 B, report 97,492 B;
  group: 2 features / 4 scenarios (3 passed, 1 failed) / 16 step rows /
  2 attachments 10,468 B, report 115,210 B via sidecar and 116,191 B via
  directory; shim story 98,075 B, group 116,660 B, group sidecar 21,579 B
  against the old reporter's 21,580 B. Static 76,459 B; baseline 99,074 B
  (1 new failure, 1 fixed); history 97,519 / 101,290 / 101,672 B, three
  newest-first runs. 11 browser checks: exactly one `<main>`, overflow −15 px
  (scrollbar gutter), 0 console/page errors, 0 http(s) requests, search
  3→1→3, inline PNGs loaded. Limits: per-story JSON synthetic (no live
  backend/MongoDB), native old HTML compared by content counts only.
- **Cucumber-js host** `@cucumber/cucumber@13.3.0`: `out.json` 3,302 B and
  `out.ndjson` 9,974 B, 1 feature / 2 scenarios (1 passed, 1 failed) / 5 steps
  / 2 attachments 140 B. Legacy JSON reports: 79,318 default, 58,418 static,
  81,202 German, 80,711 baseline, 83,031 history; Messages: 79,636 / 58,736 /
  81,545 / 81,029 / 83,349. Both summaries are 2,191 B and byte-identical; the
  baseline summary is 2,464 B with 0 new / 0 fixed / 1 still failing / 1 other,
  the history sidecar 1,655 B / 2 runs. 30 browser combinations (2 inputs ×
  5 forms × 3 viewports): one `<main>`, max overflow −15 px, zero
  console/page/http errors; row link 83.23×28 px at 1440/390 and 164.47×56 px
  at 320/200 %.
- **Playwright movies-app** `5d2cdf0`, host Playwright 1.62.1 / Chromium 151:
  full suite 123 tests (121 passed, 2 skipped, 0 failed/flaky/retries), 113
  explicit steps, 5 host attachments / 161 B of which one has an empty body, so
  Tolkira renders 4 / 161 B. Tolkira: 3 features / 123 scenarios / 121 passed /
  2 skipped / 236 step rows, 123/123 scenario source lines match
  `spec.file:spec.line`, 0 retries. Reports: 289,651 default, 269,496 static
  (recorded `--title "Playwright movies app"`), 291,417 baseline, history
  289,651 / 293,365 / 293,729 B. Baseline 0 new / 2 fixed / 0 still failing /
  1 not in run / 2 ambiguous groups; Trends 3 rows; tag panel 6 rows.
  1440/390/320 at 200 % and print clean, one `<main>`, no overflow, 0
  console/page errors and 0 external requests; static has 0 scripts and 131/131
  details open. 17 screenshots. Native Playwright HTML not compared; print
  checked by media emulation.
- **Spring PetClinic** `500158f`: full `mvn -B test` with Docker disabled
  (`DOCKER_HOST=tcp://127.0.0.1:1`) reused: BUILD SUCCESS, 18 XMLs / 938,743 B,
  79 tests / 77 passed / 2 skipped / 0 failed; the zero-test
  `PostgresIntegrationTests` document is present. Tolkira: 20 features / 79
  scenarios (77 passed, 2 skipped) / 79 step rows, 28 attachments / 69,184 B,
  all 79 scenario names match, `PostgresIntegrationTests` appears in neither
  JSON nor HTML. Reports: 284,753 default, 264,944 static, 290,459 baseline,
  288,917 history; the JSON is 44,080 B in every form. Baseline 77 fixed / 0
  new / 0 still failing; history 3 runs plus Trends. 8 browser cases: one
  `<main>`, max overflow −15 px, zero console/page errors and external
  requests, static 0 scripts. The XML and attachment byte deltas against the
  0.6.0 baseline (+1,189 / +1,283) are run-specific absolute paths and
  timestamps.
- **Cucumber-JVM examples** `f71480f`, `calculator-java-junit-jupiter` with a
  temp-only `cucumber.properties` adding `json:target/cucumber.json` (14,774 B)
  reused: 8/8 scenarios passed; 30 scenario + 6 background + 18 hooks = 54
  results. Tolkira: 36 step rows + 18 hooks + 18 text attachments / 498 B;
  summary 3 features / 8/8 scenarios / 54/54 steps. Reports: 101,872 default,
  81,674 static, 103,410 baseline, 105,985 three-run history. Static: one
  `<main>`, no `<script>`, 37/37 details open; baseline 0 new / 2 fixed /
  0 still failing plus one ambiguous legacy-JSON group; Trends 3 rows;
  history sidecar 2,495 B. 1440x900 and 390x844: no overflow, console/page
  errors or external requests. 10 screenshots. Chromium only; print/PDF/email
  not re-run for this row.

**`0.7.1` browser-gate exception (macOS).** CI run `46502772638` on `c70b9f9`
(2026-11-30) left `e2e-macos` without a runner on all three attempts: attempt 1
`20:09:01`-`20:24:03` UTC, attempt 2 `20:24:41`-`20:39:43`, attempt 3
`20:40:25`-`20:55:27`; each completed `cancelled` with 0 steps and an empty
`runner_name` after about 15 minutes, while every other job in the run passed
(`hygiene`, `check` 22/24/26, `check-windows`, `workflows`, `e2e`, `package`).
Compensating evidence: the Linux three-engine e2e is green locally and in CI
(the run's `e2e` job installed chromium, firefox and webkit and passed
`npm run test:e2e`); macOS e2e is green for `0.7.0` (CI run `46023337791` on
`bff6f5e`, `e2e-macos` success; release run `46026999042` on `v0.7.0`,
`gate-macos` success); and all five pinned hosts are byte-identical to the
`0.7.0` run except the manifest `tool.version` (see above). Written user
approval, 2026-11-30.

**`0.7.0` release run (2026-11-27, `bff6f5e`).** All five required rows ran on
the packed final tarball `tolkira-0.7.0.tgz` (706,979 B, 94 entries, SHA-256
`80490594338F4DABF6FAB3E532FB3E1BF2AA508FC8F8B93E09C0E6917012A290`); every row
was a clean install and `--version` printed `0.7.0`. Windows 11 Pro 10.0.26300,
Node 26.13.1, npm 10.8.2, JDK 21.0.9 (Temurin) and Maven 3.9.9 for the two Java
hosts (the system has only JRE 25 and no Maven), Docker daemon not running,
Playwright 1.65.1 / Chromium 159.0.8154.6 for the report checks (the Playwright
host used its own 1.62.1 / Chromium 151.0.7922.34). Screenshots at 1440x900,
390x844 and 320 px at 200 % text were captured in the temporary evidence roots
and are not committed. The host suites and producer artifacts were reused from
the `0.7.0` pre-release block: the tool changed, not the hosts, so only the CLI
re-render and the browser/content checks were re-run. Report sizes match the
pre-release block on every re-rendered form; hashes match too except the history
reports, which move only with run ids/timestamps. The installed version literal
is now `0.7.0`.

- **Seed-Test** `ce2cad8` (AI branch): host suite `tsc -b` and
  `report.service.spec.ts` 35/35 reused. Story: 1 feature / 3 scenarios
  (2 passed, 1 failed) / 12 step rows / 1 attachment 5,234 B, report 97,492 B;
  group: 2 features / 4 scenarios (3 passed, 1 failed) / 16 step rows /
  2 attachments 10,468 B, report 115,210 B via sidecar and 116,191 B via
  directory; shim story 98,075 B, group 116,660 B, group sidecar 21,579 B
  against the old reporter's 21,580 B. Static 76,459 B; baseline 99,074 B
  (1 new failure, 1 fixed); history 97,519 / 101,290 / 101,672 B, three
  newest-first runs. 11 browser checks: exactly one `<main>`, overflow −15 px
  (scrollbar gutter), 0 console/page errors, 0 http(s) requests, search
  3→1→3, inline PNGs loaded. Limits: per-story JSON synthetic (no live
  backend/MongoDB), native old HTML compared by content counts only.
- **Cucumber-js host** `@cucumber/cucumber@13.3.0`: `out.json` 3,302 B and
  `out.ndjson` 9,974 B, 1 feature / 2 scenarios (1 passed, 1 failed) / 5 steps
  / 2 attachments 140 B. Legacy JSON reports: 79,318 default, 58,418 static,
  81,202 German, 80,711 baseline, 83,031 history; Messages: 79,636 / 58,736 /
  81,545 / 81,029 / 83,349. Both summaries are 2,191 B and byte-identical; the
  baseline summary is 2,464 B with 0 new / 1 still failing, the history sidecar
  1,655 B / 2 runs. 30 browser combinations (5 forms × 2 inputs × 3 viewports):
  one `<main>`, max overflow −15 px, zero console/page/http errors; row link
  83.23×28 px at 1440/390 and 164.47×56 px at 320/200 %.
- **Playwright movies-app** `5d2cdf0`, host Playwright 1.62.1 / Chromium 151:
  full suite 123 tests (121 passed, 2 skipped, 0 failed/flaky/retries), 113
  explicit steps, 5 host attachments / 161 B of which one has an empty body, so
  Tolkira renders 4 / 161 B. Tolkira: 3 features / 123 scenarios / 121 passed /
  2 skipped / 236 step rows, 123/123 scenario source lines match
  `spec.file:spec.line`, 0 retries. Reports: 289,651 default, 269,496 static
  (recorded `--title "Playwright movies app"`), 291,417 baseline, history
  289,651 / 293,365 / 293,729 B. Baseline 0 new / 2 fixed / 0 still failing /
  1 not in run; Trends 3 rows; tag panel 6 rows. 1440/390/320 at 200 % and print
  clean, one `<main>`, no overflow, 0 console/page errors and 0 external
  requests; static has 0 scripts and 131/131 details open. 17 screenshots.
  Native Playwright HTML not compared; print checked by media emulation.
- **Spring PetClinic** `500158f`: full `mvn -B test` with Docker disabled
  (`DOCKER_HOST=tcp://127.0.0.1:1`) reused: BUILD SUCCESS, 18 XMLs / 938,743 B,
  79 tests / 77 passed / 2 skipped / 0 failed; the zero-test
  `PostgresIntegrationTests` document is present. Tolkira: 20 features / 79
  scenarios (77 passed, 2 skipped) / 79 step rows, 28 attachments / 69,184 B,
  all 79 scenario names match, `PostgresIntegrationTests` appears in neither
  JSON nor HTML. Reports: 284,753 default, 264,944 static, 290,459 baseline,
  288,917 history; the JSON is 44,080 B in every form. Baseline 77 fixed / 0
  new; history 3 runs plus Trends. 8 browser cases: one `<main>`, max overflow
  −15 px, zero console/page errors and external requests, static 0 scripts.
  The XML and attachment byte deltas against the 0.6.0 baseline (+1,189 /
  +1,283) are run-specific absolute paths and timestamps.
- **Cucumber-JVM examples** `f71480f`, `calculator-java-junit-jupiter` with a
  temp-only `cucumber.properties` adding `json:target/cucumber.json` (14,774 B)
  reused: 8/8 scenarios passed; 30 scenario + 6 background + 18 hooks = 54
  results. Tolkira: 36 step rows + 18 hooks + 18 text attachments / 498 B;
  summary 3 features / 8/8 scenarios / 54/54 steps. Reports: 101,872 default,
  81,674 static, 103,410 baseline, 105,985 three-run history. Static: one
  `<main>`, no `<script>`, 37/37 details open; baseline 0 new / 2 fixed /
  0 still failing plus one ambiguous legacy-JSON group; Trends 3 rows.
  1440x900 and 390x844: no overflow, console/page errors or external requests.
  10 screenshots. Chromium only; print/PDF/email not re-run for this row.

**`0.7.0` pre-release run (2026-11-27, `ce105aa`).** All five required rows ran
on the packed pre-release tarball `tolkira-0.6.1.tgz` (707,008 B, 94 entries,
SHA-256 `DC4C0DBC0D8A75319D4B3F39000C59CFA0283937304AC43536E5CBEFA9C812F2`);
the tarball carries the `0.6.1` version literal because the 0.7.0 bump follows
this matrix. Windows 11 Pro, Node 26.13.1, npm 10.8.2, JDK 21.0.9 (JetBrains
JBR) and Maven 3.9.9 for the two Java hosts (the system has only JRE 25 and no
Maven), Docker daemon not running, Playwright 1.65.1 on Chromium (the Playwright
host used its own 1.62.1 / Chromium 151) for the report checks. Screenshots at
1440x900, 390x844 and 320 px at 200 % text were captured in the temporary
evidence roots and are not committed. All rows were clean installs into
temporary projects, no repo link.

- **Seed-Test** `ce2cad8` (AI branch): `tsc -b` exit 0 and
  `report.service.spec.ts` 35/35. Story: 1 feature / 3 scenarios (2 passed,
  1 failed) / 12 step rows / 1 attachment 5,234 B, report 97,492 B; group:
  2 features / 4 scenarios (3 passed, 1 failed) / 16 step rows / 2 attachments
  10,468 B, report 115,210 B via sidecar and 116,191 B via directory; shim
  story 98,075 B, group 116,660 B, group sidecar 21,579 B against the old
  reporter's 21,580 B, deep-equal except one trailing LF. Static 76,459 B;
  baseline 99,074 B (1 new failure, 1 fixed); history 97,519 / 101,290 /
  101,672 B, three newest-first runs. 11 browser checks: exactly one `<main>`,
  overflow −15 px (scrollbar gutter), 0 console/page errors, 0 http(s)
  requests, search 3→1→3, inline PNGs loaded. The skipped-attachment notice was
  not triggered (0 skipped attachments). Limits: per-story JSON synthetic (no
  live backend/MongoDB), native old HTML compared by content counts only.
- **Cucumber-js host** `@cucumber/cucumber@13.3.0`: `out.json` 3,302 B and
  `out.ndjson` 9,974 B, 1 feature / 2 scenarios (1 passed, 1 failed) / 5 steps
  / 2 attachments 140 B. Legacy JSON reports: 79,318 default, 58,418 static,
  81,202 German, 80,711 baseline, 83,031 history; Messages: 79,636 / 58,736 /
  81,545 / 81,029 / 83,349. Both summaries are 2,191 B and byte-identical; the
  baseline summary is 2,464 B with 0 new / 1 still failing, the history sidecar
  1,655 B / 2 runs. 30 browser combinations (5 forms × 2 inputs × 3 viewports):
  one `<main>`, max overflow −15 px, zero console/page/http errors; row link
  83.23×28 px at 1440/390 and 164.47×56 px at 320/200 %. The notice comment
  appears once in all four scripted forms and not in static.
- **Playwright movies-app** `5d2cdf0`, host Playwright 1.62.1 / Chromium 151:
  full suite 123 tests (121 passed, 2 skipped, 0 failed/flaky/retries), 113
  explicit steps, 5 host attachments / 161 B of which one has an empty body, so
  Tolkira renders 4 / 161 B. Tolkira: 3 features / 123 scenarios / 121 passed /
  2 skipped / 236 step rows, 123/123 scenario source lines match
  `spec.file:spec.line`, 0 retries. Reports: 289,651 default, 269,496 static,
  291,417 baseline, history 289,651 / 293,365 / 293,729 B. Baseline 0 new /
  2 fixed / 0 still failing / 1 not in run; Trends 3 rows; tag panel 6 rows.
  1440/390/320 at 200 % and print clean, one `<main>`, no overflow, 0
  console/page errors and 0 external requests; static has 0 scripts and 131/131
  details open. The first full host attempt hit one host-only timing flake
  (`network-abort-search`); the clean full rerun is recorded. Native Playwright
  HTML not compared; print checked by media emulation.
- **Spring PetClinic** `500158f`: full `mvn -B test` with Docker disabled
  (`DOCKER_HOST=tcp://127.0.0.1:1`) BUILD SUCCESS, 18 XMLs / 938,743 B: 79
  tests / 77 passed / 2 skipped / 0 failed; the zero-test
  `PostgresIntegrationTests` document is present. Tolkira: 20 features / 79
  scenarios (77 passed, 2 skipped) / 79 step rows, 28 attachments / 69,184 B,
  all 79 scenario names match, `PostgresIntegrationTests` appears in neither
  JSON nor HTML. Reports: 284,753 default, 264,944 static, 290,459 baseline,
  288,917 history; the JSON is 44,080 B in every form. Baseline 77 fixed / 0
  new; history 3 runs plus Trends. 8 browser cases: one `<main>`, max overflow
  −15 px, zero console/page errors and external requests. The XML and
  attachment byte deltas against the 0.6.0 baseline (+1,189 / +1,283) are
  run-specific absolute paths and timestamps, not content differences.
- **Cucumber-JVM examples** `f71480f`, `calculator-java-junit-jupiter` with a
  temp-only `cucumber.properties` adding `json:target/cucumber.json` (14,774 B):
  8/8 scenarios passed; 30 scenario + 6 background + 18 hooks = 54 results.
  Tolkira: 36 step rows + 18 hooks + 18 text attachments / 498 B; summary 3
  features / 8/8 scenarios / 54/54 steps. Reports: 101,872 default, 81,674
  static, 103,410 baseline, 105,985 three-run history. Static: one `<main>`, no
  `<script>`, 37/37 details open; baseline 0 new / 2 fixed / 0 still failing
  plus one ambiguous legacy-JSON group; Trends 3 rows. 1440x900 and 390x844:
  no overflow, console/page errors or external requests. The default report is
  7,206 B larger than the 0.6.0 reference at identical counts, the expected
  0.7.0 shell growth (incident panel, notice, toolbar fix).

**`0.6.1` release run (2026-11-25, tag `v0.6.1` at `3bd2c87`).** Release run
`45649497193` passed: the Linux gate ran hygiene, check and the three-engine
browser suite, the macOS gate ran the three-engine browser suite, and the
publish job built, packed, installed and smoke-tested the CLI before staging
the package. The host evidence for this release is the `0.6.1-hardening` block
above: its five rows ran on a tarball from `c791898` whose `src/`, `scripts/`
and `test/fixtures` are identical to the tag, so only the version literal,
tests and docs differ; no row was re-run on the 0.6.1 literal. CI packed 80
entries, 657.3 kB, npm shasum
`9ed6f3a5adfb627be285e4f81fdba18d5de962ff`, staged `tolkira@0.6.1` with id
`234439a9-bfea-4597-89c4-4a9e60537076` and tag `latest`; the provenance
statement reached log index `4106198783`. The maintainer approved the staged
package on 2026-11-25 and the registry now serves `latest: 0.6.1`. The published
tarball is 657,269 B with SHA-256
`89E9993C30B4D09111FA4FCB98C977F795A3F9396A72D2416E23C232DD616C54` (80
entries; `dist/cli.js` and `dist/index.js` present), its npm shasum and
integrity match the staged values, and `npm audit signatures` verified 17
registry signatures and 7 attestations. A global install of the published
package printed `0.6.1`, rendered the fixture default report at 66,371 B, the
static report at 47,783 B without a `<script>` and a 1,039 B `--json` summary.
The table above keeps its last full release run (0.6.0).

**`0.5.1` release run (2026-11-23, final tarball).** All five required rows ran
on the packed 0.5.1 tarball (`tolkira-0.5.1.tgz`, 581,397 B, SHA-256
`C584C33B704BAC7539910916ABF280A8030CBB0E08432916BFB691A191234364`) in
temporary directories outside the repo: Node 26.13.1, npm 10.8.2, JDK
21.0.13.1 (Temurin) and Maven 3.9.9, Docker daemon not running. Screenshots at
1440x900 and 390x844 were captured in the temporary evidence root and are not
committed. Baselines were re-measured because the 0.5.0 numbers came from
subsets or other invocations: Playwright runs the full 123-test suite,
Cucumber-JVM uses the `calculator-java-junit-jupiter` module, and PetClinic now
runs the full `mvn test` (18 XMLs, 79 tests) rather than its earlier unit
scope. That full suite was the B-047 acceptance: the zero-test
`PostgresIntegrationTests` Surefire document is skipped and the directory
renders 20 features / 79 scenarios / 77 passed / 2 skipped. Report bytes and
attachment totals move with run-specific ids, timestamps and absolute paths;
counts and statuses match the earlier baseline on every row.

**`0.6.0` release run (2026-11-24, host-validated tarball).** All five required
rows ran on the packed 0.6.0 tarball (`tolkira-0.6.0.tgz`, 631,852 B,
SHA-256 `7946DF21455E1899D7AC4E6B609B54C37A0BA870C522162195C98BD6BCE2A928`) in
temporary directories outside the repo: Windows 11 Pro 10.0.26300, Node 26.13.1,
npm 10.8.2, JDK 21.0.9 (JetBrains JBR) and Maven 3.9.9 for the two Java hosts
(the system has only JRE 25 and no Maven), Docker daemon not running, Playwright
1.65.1 on Chromium for the report checks. Screenshots at 1440x900, 390x844 and
320 px at 200 % text were captured in the temporary evidence roots and are not
committed. The default report is 170 B larger than in 0.5.1 because the client
script measures the wrapped sticky bar; other byte movement comes from
run-specific ids, durations and absolute paths. Counts and statuses are
unchanged on every row. Each row also ran `--static`, `--baseline` and a
three-run `--history`: static reports have one `<main>`, no `<script>`, no tab
roles and every `<details>` open; baseline panels show the localized badges and
the four tracked counts; Trends shows three newest-first rows. The baseline
"Not in this run" list has no entries in the requested projections because a
row removed from the baseline is classified as `added`; the Playwright row
closed that gap with a supplemental run where the current input lacked the
removed scenario. No check produced a console error, a page error, horizontal
overflow (the raw `-15` is the scrollbar gutter) or an http/https request.
The final repack (632,712 B, SHA-256
`C016225E1E73DF1E19281947C3771162286727F96831078B4F696AA5879587B7`) is a
documentation-only correction to the shipped docs plus one source comment, with
rebuilt bundles and no behaviour change. Its install smoke on a fresh directory
passed: `--version` `0.6.0`, a default report of 70,428 B with the scroll-offset
script, and a `--static` report of 51,229 B with no `<script>`. The host rows
above ran on the same code.

**`history-window` re-check (2026-11-23).** The change touches the CLI, the
history sidecar and the Trends list only: no input adapter, report shell, print,
PDF, email or compat-shim code changed, so no host row is required. The
compatibility evidence is the 0.5.0 older-reader check in the change's
`tasks.md`: a schema-2 sidecar exits 1 with `unsupported schema version "2"` and
keeps its SHA-256; the default report, CI and JSON stay byte-identical against
the 0.5.1 tarball, and the email differs only in its generated timestamp. The
`test/e2e/trends.spec.ts` run covers the two-run Trends tab. The 320 px /
200 % tab-visibility exception (user-approved, 2026-11-23) is closed:
`0.6-static-no-js` task 3.5 wraps the strip and the updated trends spec passes on
Chromium, Firefox and WebKit at 320, 390 and 320/200 %.

**`static-no-js` host check (2026-11-24, Windows).** Official
`@cucumber/cucumber@13.3.0` temp host on Node 26.13.1 / npm 10.8.2: one feature
with a passing and a failing scenario, each attaching a 70 B inline PNG.
`out.json` is 2,456 B and `out.ndjson` 6,991 B; the summary is 1 feature /
2 scenarios (1 passed, 1 failed) / 2 steps / 2 attachments (140 B). The current
tree's CLI wrote default 71,761 B, default with three history runs 75,552 B,
static without history 52,761 B and static with three runs 56,691 B.
Playwright 1.65.1 on Chromium, Firefox and WebKit: the static report at 320,
390, 768, 1024 and 1440 px and 320 px at 200 % text shows one `<main>`, no tab
roles, every `<details>` open, the inline image and Report/Details/Trends, with
no document overflow and no network request; print shows all three sections and
no topbar. The default report keeps three tabs, the toolbar and search, with no
overflow at 1440/390 and no page errors. The other four required host rows and
the Linux/macOS runs were not re-run for this slice; the table marks those four
0.5.1 rows as not re-run for `static-no-js`, and they stay pending for CI or the
next release. The 0.6.0 release run above closes that pending state.

**`baseline-comparison` host check (2026-11-24, Windows).** Official
`@cucumber/cucumber@13.3.0` artifact from the `static-no-js` host (Node 26.13.1,
npm 10.8.2): `out.ndjson` 6,991 B, 1 feature / 2 scenarios (1 passed, 1 failed) /
2 steps / 2 inline PNG attachments (140 B). A fresh producer run in a new temp
project hit a Cucumber-side support-code loader error before executing any
scenario (`Given` reported status `PENDING`), so the artifact was reused; the
change does not touch the input adapters. A baseline projection with the two
statuses flipped plus one removed scenario produced a valid comparison. On the
final tree the CLI wrote default 71,746 B and baseline 73,471 B (+1,725 B,
including the 1,058 B conditional `BASELINE_CSS`); the baseline JSON is 2,457 B
against 1,976 B default (+481 B), and the static baseline report is 54,453 B.
The CI line read `Baseline: 1 new failure · 1 fixed · 0 still failing · 1 not
in this run` (75 B with its newline). The baseline file's bytes and mtime were
unchanged. Playwright 1.65.1 / Chromium at 1440x900 and 390x844: the panel,
`Not in this run` and the fixed badge are visible, no document overflow
(-15 px scrollbar offset at both widths) and no console or page errors; print
media keeps the panel and list. The other required host rows and the
Linux/macOS runs were not re-run for this slice; they stayed pending for CI or
the next release. The 0.6.0 release run above closes that pending state.

The earlier +1,723 B and 1,690 B figures are superseded. The 1,690 B value was
not reproducible from a named fixture or artifact. The final host delta is
+1,725 B (1,058 B `BASELINE_CSS` + 667 B panel/badges/plural copy). The
one-run standard-fixture measurement with
`node scripts/baseline-bytes.mjs` (the script fixes the title `Byte check` and
prints its host/date; reports embed the generation date) is +1,426 B
for `test/fixtures/messages/examples-tables.ndjson` and +1,393 B for
`test/fixtures/legacy/failed.json`. Those deltas differ by panel content length,
not by a missing stylesheet: both include the same 1,058 B `BASELINE_CSS`.

**`size-details-followups` host check (2026-11-23).** The Seed-Test story
artifact rendered with the 0.5.1 tarball and `--locale de` (90,842 B): at
560x900 the Details Run panel is one 475 px track and the exact byte row
(`90.842 Byte`) stays on one line; at 1440x900 two tracks at 124.469 / 186.719
px (first-track share 0.39998); A4 print emulation (703 px content) two tracks
at 257.594 / 386.406 px (share 0.39999); 320 px at 200 % text keeps the row on
one line. No horizontal overflow and no console or page errors. The A4 check
used print-media emulation, not a generated PDF file.

**`metadata-links` re-check (2026-11-22).** Seed-Test pin `ce2cad8` was re-run
with the unreleased `metadata-links` working-tree tarball (540,724 B, package
version 0.4.0). The patched host compiles with `tsc -b` and passes
`report.service.spec.ts` 35/35. The story report is 115,005 B and the group
report 116,054 B plus its sidecar. A temporary `CI run` URL was added to the
temporary host only; the header and Details links carry the normalized `href`
and `rel="noopener noreferrer"` in both reports. No overflow at 1440, 390 or
320 + 200 % text zoom, and no console errors. The Seed-Test row's unrun limits
still apply: live cucumber-js, MongoDB/auth/full backend, Linux/Node 22; the
per-story JSON is synthetic and the ESM AI branch still needs the named/await
import.

**`size-diagnostics` re-check (2026-11-22).** Seed-Test pin `ce2cad8` with the
unreleased `size-diagnostics` working-tree tarball (546,574 B, package version
0.4.0): `tsc -b` and `report.service.spec.ts` 35/35. The story report (116,113
B) and group report (117,137 B) show the input row, decoded attachment row,
exact report HTML row and largest-attachment list; the group input is the
20,550 B sidecar, with 2 attachments / 13,295 B and the top two listed. No
overflow at 1440, 390 or 320 + 200% and no console errors. The Playwright
movies-app host at `5d2cdf0` (`playwright.json`, Playwright 1.65.0 / Chromium
158, 8/8 tests) renders 24,760 B input, 3 attachments / 85 B, the three largest
and 89,904 B exact report HTML; no overflow at the same widths. The temporary
`CI run` metadata from the metadata-links check remains in the temp host only.
The Seed-Test row's unrun limits apply.

**`flaky-trends` re-check (2026-11-22).** Playwright movies-app pin `5d2cdf0`:
two CLI runs over the host JSON and a temporary copy with one `@flaky` tag,
sharing a history sidecar. The Trends table shows two rows, Flaky `0`/`1` and
Flaky share `0%`/`12.5%`, plus the proxy note; no document overflow at 1440,
390 or 320 + 200%, the table scrolls internally (947/1895 px), and there are no
console errors. The Seed-Test compat shim has no `--history` option, so the
Trends host check uses the Playwright artifact; the Seed-Test report-shell row
from size-diagnostics still applies. A4 print is covered by
`test/e2e/print.spec.ts` with the 7 pt Trends table.

**`attachment-skip-reasons` re-check (2026-11-22).** Local Playwright 1.65.0
JSON fixture rendered with the built 0.5.0 CLI: one outside-root, one missing
and one Windows-locked unreadable path attachment. The run counts 3 and the
report lists `outside.png` / `missing.png` / `locked.png` with reasons outside /
missing / unreadable; the names lose their `shots/` prefix and no absolute
fixture, outside or working-directory path appears in the HTML. The stderr
warning stays count-only. The run-level count now includes missing, unreadable,
not-regular and non-local paths. Playwright movies-app pin `5d2cdf0` over
`playwright.json`: 8/8 scenarios, no document overflow at 1440 or 390 and no
console errors.

**`report-css-minify` re-check (2026-11-22).** Playwright movies-app pin
`5d2cdf0`, `playwright.json` (24,760 B; 8/8 tests, 36/36 steps, 3 attachments /
85 B), rendered with the minified report from the current tree (`--title
"Movies app size"`): 84,752 B. Playwright 1.62.1 / Chromium 151.0.7922.34 at
1440x900 and 390x844: no document overflow (1425/1440 and 375/390 px), all 8
scenarios expand, no console or page errors. Locally `REPORT_CSS` is 46,344 B
source -> 40,290 B minified, 6,054 B (13.06 %) smaller.

**`retry-evidence` re-check (2026-11-22).** Checked-in
`test/fixtures/playwright/retry-evidence.json` (2,616 B, synthetic Playwright
JSON shape per `test/fixtures/playwright/PROVENANCE.md`, config version 1.65.0)
rendered with the built 0.5.0 CLI (`--title "Retry evidence"`): 1 scenario, 1
earlier attempt, 67,516 B report. Playwright 1.65.1 / Chromium 159.0.8154.6 at
1440x900 and 390x844: the collapsed `Earlier attempts (1)` block shows a failed
attempt, 1.2 s and `Error: payment gateway timed out`, expands to exactly one
image, and the final summary keeps its own attachment count. No document
overflow (1425/1440 and 375/390 px), no earlier-block overflow and no console or
page errors.

**`report-size-units` small-change record (2026-11-23).** Small change, relies
on the fixture/e2e gate. No host row was re-run for this slice. The maintainer
approved this documented exception for 0.5.0 on 2026-11-23 as part of the
release approval; the next release re-runs every required row. The last recorded
final host reports are Seed-Test 116,113/117,137 B and Playwright movies-app
89,904 B, largest 117,137 B. The two Java hosts (PetClinic, Cucumber-JVM) were
not re-measured for this slice; their reports embed the same ~40 KB stylesheet
and client bundle, so they stay far below 1 MiB. The changed ≥1 MiB branch is
covered by the 1.1 MB unit and e2e fixtures; the sub-1 MiB branch is
byte-identical.

The 2026-11-20 wild-install probe is separate from this matrix but recorded
here: the packed tarball is 522,870 B with three runtime dependencies; a clean
consumer install is 6.71 MB and has no playwright; global, npx, pnpm and Yarn PnP
PDF runs worked with a project peer; `chromiumSandbox: true` worked on Windows.

**`0.6.1-quality-pass` host check (2026-11-24, pre-release tarball).** The
tarball packed from the `4414826` tree (`tolkira-0.6.0.tgz`, 641,686 B, SHA-256
`7C21915BD364A2EBD8F5103856B36E76F071D8BEDE66466482B8004E67B5172C`) installed
as 0.6.0 and printed `0.6.0` from `--version` in all three host tools.
Seed-Test at `ce2cad8` (AI branch) passed `tsc -b` and
`report.service.spec.ts` 35/35: story 88,794 B (1 feature / 3 scenarios, 2
passed and 1 failed / 12 step rows / 1 attachment of 5,234 B), group 106,406 B
(2 features / 4 scenarios, 3 passed and 1 failed / 16 step rows / 2 attachments
of 10,468 B), directory cross-check 107,387 B, shim story 89,377 B and shim
group 107,856 B plus the 21,579 B sidecar, deep-equal to the old reporter's
21,580 B sidecar (one trailing newline; old HTML 59,954 / 87,798 B). Static was
69,407 B, baseline 90,309 B (1 new failure, 1 fixed) and history 88,821 /
92,591 / 92,973 B with three runs; the eight summary payloads are byte-identical
to the 0.6.0 row. The official `@cucumber/cucumber@13.3.0` host on Node 26.13.1
/ npm 10.8.2 produced `out.json` 3,302 B and `out.ndjson` 9,974 B (2 scenarios,
1 passed and 1 failed / 5 steps / 2 inline PNGs of 140 B): legacy 72,569 B and
Messages 72,695 B with both 2,191 B summaries byte-identical (SHA-256
`9A8F9CB22707A97621E0E22AF571C33E3712587EE0F4BA78A66A6AC72B456C06`), static
53,315 B, baseline 74,084 B (1 new failure, 1 fixed, 0 not in this run) and
history 72,722 / 76,482 / 76,859 B with three runs. Playwright movies-app at
`5d2cdf0` with its host Playwright 1.62.1 ran the full suite: 123 tests (121
passed, 2 skipped, 0 failed or flaky, 0 retries), 113 explicit steps and 5 host
attachments / 161 B of which one has an empty body, so Tolkira counts 4 / 161 B;
3 features / 123 scenarios / 236 step rows / 281,547 B report, 123/123 scenario
source lines match `spec.file:spec.line`, the final statuses are 121 passed and
2 skipped, every scenario start date matches its final result, the header is
`2026-11-24 21:37 UTC` and no `1970` remains; static 263,017 B, baseline 283,086
B (2 fixed and 2 ambiguous groups, with the supplemental not-in-run report
279,789 B listing 1 not in this run) and history 281,541 / 285,291 / 285,663 B
with three Trends rows. Playwright 1.65.1 / Chromium 159.0.8154.6 checked all
45 report/viewport combinations (default and static reports at 1440x900,
390x844 and 320x700 at 200 % text): exactly one `<main>`, exactly one banner,
every `runHead` and every Report/Details/Trends panel inside `main` with the
panel IDs and `tabpanel` roles intact (static: no tab roles, no `<script>`, all
details open), no horizontal overflow (the raw -15 px is the scrollbar gutter),
no console or page errors, no http/https requests, and summary/report/Details
attachment parity (Seed-Test 1/1/1 and 2/2/2, Cucumber-js 2/2/2, Playwright
4/4/4). Counts and statuses are unchanged against the 0.6.0 row; default report
bytes moved by +115 B on Seed-Test, +117 B on Cucumber-js and +108 B on
Playwright (static +117 / -7 / +110 B, history +113..+115, +126..+133 and
+106 B) with run-specific ids, durations and the approved shell changes. The
Seed-Test per-story JSON remains synthetic (no live backend/MongoDB) and the
native reporter HTML was compared by content only.

**`0.6.1-hardening` host check (2026-11-25, pre-release tarball).** All five
required rows ran on the packed pre-release tarball (`tolkira-0.6.0.tgz`,
656,762 B, SHA-256
`1DF81A0CCC3284DB6BED17B477F985219862C6D55025916DD80EAC7E1115A22C`, packed from
`c791898`; `--version` prints `0.6.0`), except Cucumber-JVM, which used a second
pack of the same tree from `1b74ec0` (657,262 B, SHA-256
`90EAE945924388DECF706DC0EA447698D3D2FDE1E5417A0C286155D1A3C67F99`) that differs
in docs only (`git diff c791898..HEAD -- src` is empty). Windows 11 Pro
10.0.26300, Node 26.13.1, npm 10.8.2, JDK 21.0.13.1 (Temurin) and Maven 3.9.9
for the two Java hosts, Docker daemon not running, Playwright 1.65.1 /
Chromium 159.0.8154.6. Screenshots at 1440x900, 390x844 and 320 px at 200 % text
stayed in the temporary evidence roots. Counts and statuses are unchanged
against the 0.6.0 row on every host; report bytes move with run-specific ids,
durations and host text plus the approved shell and legacy-date changes. Every
view check recorded exactly one `<main>`, exactly one banner, no horizontal
overflow (the raw -15 px is the scrollbar gutter), no console or page error and
no http/https request; every static report has no `<script>`, no tab roles and
all details open. Print, PDF and email were not re-run.

**Seed-Test.** At `ce2cad8` (AI branch, detached) `tsc -b` and the backend
`report.service.spec.ts` passed 35/35, and the host artifacts are byte-identical
to the 0.6.0 row (story 9,782 B; group 9,033 and 8,956 B). Story report
88,758 B (1 feature / 3 scenarios, 2 passed and 1 failed / 12 step rows /
1 attachment of 5,234 B) and group merged sidecar 106,214 B with the directory
cross-check at 107,195 B (2 features / 4 scenarios, 3 passed and 1 failed /
16 step rows / 2 attachments of 10,468 B). The summaries are 3,497 B
(`114398C08B7D4C08B44D2E1AD646D67962AA44680823DFA70A1A040015DC542C`) and 4,446 B
(`94AE7BD7AD97030CF95C914D20BA021F04C397A7428D83B931F96FF7266D896F`), with the
directory and merged-sidecar summaries byte-identical. Static 69,371 / 87,575 B,
baseline 90,273 / 108,710 B (1 new failure and 1 fixed each) and history
88,788 / 92,664 / 93,099 B and 107,225 / 111,009 / 111,398 B with three
newest-first Trends rows. The shim story is 89,185 B and the group 107,622 B;
the 21,579 B sidecar is deep-equal to the old reporter's 21,580 B sidecar (one
trailing LF), a second run with the sidecar present keeps 2 features /
6 elements, and the native old HTML is 59,954 / 87,798 B. The 48 HTML, JSON,
Markdown and stdout files contain no local user name, `Users\`, `file:` or
absolute path, including `--json` and `--ci markdown`; `file:///C:/Users/<profile>/...`
and `file:///home/<account>/...` display as `features/Login<id>.feature` and
`features/login.feature`, and the copied failure text is clean. No run date, no
date cell and no `1970`. Summary scenarios are UTF-16 ordered, the tag strip puts
`@Apple` before `@zebra`, the all-passed probe renders `Zebra/apple/Öpfel`, and
the failed-first feature/source order is the unchanged triage order; two
identical runs are byte-identical. Attachment parity 1/1/1 and 2/2/2. Limits:
the per-story JSON is synthetic (no live backend/MongoDB), native HTML was
compared by content and print/PDF/email were not re-run.

**Cucumber-js.** Official `@cucumber/cucumber@13.3.0` on Node 26.13.1 /
npm 10.8.2 produced `out.json` 3,156 B and `out.ndjson` 9,742 B (1 feature /
2 scenarios, 1 passed and 1 failed / 5 steps / 2 inline PNGs of 140 B) and
exited 1 from the expected failure. Tolkira wrote legacy 72,023 B and Messages
72,299 B; both summaries are 2,091 B and byte-identical (SHA-256
`c10cfe87ecb5f4e2d744e86623ced5527c54c64b42a00e9f31291ca13a2ae650`). Static
53,089 B, baseline 73,538 B (1 new failure, 1 fixed, 0 still failing, 0 not in
this run), history 72,023 / 75,761 / 76,127 B with three Trends rows, CI
Markdown 611 B and the baseline CI line 75 B. The `2026-11-24 23:57 UTC` header
matches `testRunStarted` and no `1970` appears; scenario names are UTF-16 sorted
and stable; attachment parity is 2/2/2. Privacy: the display URI is
`features/host.feature` with no `file:` URL or absolute input/output path in the
metadata, but the literal whole-surface check is red on the producer's failure
stack, which carries the local user segment and
`C:\Users\<user>\...\steps.js:18:9` into the HTML error block and `data-search`,
the `--json` step message, the CI Markdown and the copied failure text; see the
approved exception below. Native Cucumber HTML was not generated.

**Playwright movies-app.** Pin `5d2cdf08e12a454132b6c86b3f72718d257ca460` with
the host's Playwright 1.62.1: the full suite ran 123 tests (121 passed,
2 skipped, 0 failed or flaky, 0 retries) with 113 nested steps and 5 host
attachments / 161 B of which one has an empty body, so Tolkira counts 4 / 161 B;
the extracted JSON input is 192,551 B. Tolkira wrote 3 features / 123 scenarios
/ 236 step rows in 281,542 B, `--json` 73,605 B, static 263,012 B, baseline
283,081 B (2 fixed and 2 ambiguous groups) with the supplemental 279,783 B
report listing 1 not in this run, history 281,541 / 285,295 / 285,669 B with
three Trends rows and CI Markdown 482 B. All 123 scenario source lines equal
`spec.file:spec.line` byte-for-byte and stay relative; the final statuses are
121 passed and 2 skipped, every scenario start date matches its final result,
the header is `2026-11-25 00:01 UTC` and no `1970` appears. No local user name,
`file:` URL or absolute path appears in HTML, JSON, Markdown, the 16,157 copied
characters or the visible text, and the clean run has no copy surface. Two
renders are byte-identical (SHA-256
`b9475ab862405ec4557432aa42ae5d8cc5587a66f66b85c606de14fd02b9aa1f`), the
feature/matrix/tag order equals the prior host report, tags are UTF-16 sorted,
and a single input has no source strip. Attachment parity 4/4/4; the native
Playwright HTML is 855,603 B and matches 123 tests / 121 passed / 0 failed /
0 flaky / 2 skipped across the three projects. Limits: the host uses its
deterministic local mock (no live TMDB) and the native report was compared by
content counts, not pixels.

**Spring PetClinic.** At `500158f` a full `mvn -B test` with Docker off wrote
18 Surefire XMLs / 1,089,965 B and ran 79 tests (77 passed, 2 skipped, 0 failed,
`BUILD SUCCESS`); `MySqlIntegrationTests` skips its two Docker tests and
`PostgresIntegrationTests` writes a zero-test document. The XML total above the
0.6.0 row is properties only (`java.class.path` and `surefire.test.class.path`
each carry the longer temp `m2` path, +4,245 B each). Tolkira on
`target/surefire-reports`: 20 features / 79 scenarios (77 passed, 2 skipped) /
79 step rows / 28 attachments / 67,650 B, default 277,371 B, static 259,208 B,
baseline 283,077 B (0 new failures, 77 fixed, 0 still failing, 0 not in this
run; CI line 76 B) and history 277,371 / 281,133 / 281,490 B with three
newest-first rows; `--json` is 44,076 B and `--ci markdown` 540 B. All 79
scenario names match the 80 Surefire `<testcase>` elements (the extra is the
zero-test placeholder) and `PostgresIntegrationTests` appears in neither JSON
nor HTML. Crafted entity cases: a bare `&` in an attribute or text, `&nbsp;` and
200 bare `&` each exit 1 with `invalid entity reference` and write no report;
the five named entities and `&#160;`, `&#xA0;`, `&#x1F600;` decode; rejection
leaves a pre-existing output file byte-identical. Display URIs are bare
`TEST-*.xml` for relative and absolute inputs, and the JSON and CI text have no
user name, `file:` or drive prefix. There is no date cell or Details date row
(header: `JUnit XML / Tolkira report`, `Tolkira report`, `20 features`,
`79 scenarios with results`, `Test time 6.79 s`, `JUnit XML`) and no `1970` in
HTML, JSON, CI or Trends. Feature, scenario, source, tag (0) and matrix (20
rows) order is identical between runs 1 and 3, and the JSON scenario order is
stable. Attachment parity 28/28/28. The baseline shows 77 fixed against the
0.6.0 row's 76 because that row does not record how its baseline was built; a
status flip of all 77 passed scenarios yields 77. The report is 3,529 B smaller
than the 0.6.0 row because the host's own `system-out` text is shorter, not
because of a shell change. Privacy is red only for nine copied Spring Boot
`system-out` lines naming the OS user (see the approved exception); copied
failure text was not exercised because no scenario failed. Limits:
Docker/Testcontainers off, native Surefire HTML not generated (content
comparison only).

**Cucumber-JVM.** At `f71480f`, module `calculator-java-junit-jupiter`, a
temp-only `cucumber.properties` (`cucumber.plugin=json:target/cucumber.json`,
restored afterwards): JDK 21.0.13.1 and Maven 3.9.9 ran 8/8 tests with
`BUILD SUCCESS`. The JSON is 14,625 B; three reruns gave 14,607-14,663 B, so the
earlier 14,760 B is a run-specific duration sample, not a content difference.
Tolkira: 3 features / 8 scenarios / 8 passed, 36 step rows (30 scenario + 6
background) and 18 hooks, 18 text attachments / 498 B, report 94,369 B, `--json`
11,145 B (SHA-256
`AC6CF0695FED8E0D3E7109B49D88E73028E30BC5173671E859CBAF3760EAB24C`), static
75,818 B, baseline 95,795 B / summary 11,385 B (0 new, 0 fixed, 0 still failing,
0 not in this run, 1 ambiguous legacy-JSON group; a supplemental three-failure
baseline reproduces the prior row's 3 fixed / 1 ambiguous), history
94,369 / 98,098 / 98,480 B with a 2,492 B sidecar and three newest-first rows,
CI Markdown 341 B. Every `classpath:com/example/...` URI is unchanged and no
drive path, `file:`, user name, `AppData` or temp root appears. There is no
header date and no `Started:` cell and no `1970`: the JVM JSON has scenario
`start_timestamp` values but no `options.startedAt`, and the hardened legacy
adapter invents no run date. Two default runs are byte-identical (SHA-256
`203640BDEBBB0AFCFAC72CBE1CA6F83F43DFDB49360B5BE2E36D26398EEAA8E5`) and the
three host reruns keep the same feature, tag, source and matrix order.
Attachment parity 18 / 498 B. Limits: Chromium only for this row; the artifact
has no absolute or file-URL URIs and no failing scenario, so the display-URI
rule and copied failure text were not exercised there.

**`0.7-tag-overview` host check (2026-11-26, pre-release tarball).** The change
touches the report shell only (a Details tag overview); the input adapters are
unchanged, so the five required rows reused the producer artifacts recorded for
`0.6.1-hardening` instead of re-running the host suites. Seed-Test pin `ce2cad8`
(AI branch): story 9,782 B, 1 feature / 3 scenarios (2 passed, 1 failed),
12 step rows, 1 attachment 5,234 B, report 90,559 B, static 71,172 B, tag panel
3 rows with the failing tag first; group 17,989 B, 2 features / 4 scenarios
(3 passed, 1 failed), 16 step rows, 2 attachments 10,468 B, report 109,258 B,
static 89,638 B, panel 4 rows. Cucumber-js `@cucumber/cucumber@13.3.0`:
`out.json` 3,302 B and `out.ndjson` 9,974 B, both 1 feature / 2 scenarios
(1 passed, 1 failed) / 5 steps / 2 inline PNGs 140 B, summaries byte-identical
(2,191 B), reports 72,411 / 72,687 B, static 53,157 / 53,433 B; untagged, so no
panel, no `.tagTable` and no tag CSS. Playwright movies-app pin `5d2cdf0`
(host 1.62.1, 232,903 B): 3 features / 123 scenarios (121 passed, 2 skipped),
236 step rows, 4 attachments 161 B, report 283,833 B, static 265,303 B, panel
6 rows (`@agent` 58/0/0, `@mocking` 4/0/0, `@fixme` 1/0/1, `@iframe` 1/0/0,
`@movies` 1/0/0, `@skip` 1/0/1). Spring PetClinic pin `500158f` (18 XMLs
937,554 B): 20 features / 79 scenarios (77 passed, 2 skipped), 79 step rows,
28 attachments 67,901 B, report 277,629 B, static 259,466 B; untagged, and the
zero-test `PostgresIntegrationTests` document appears in neither JSON nor HTML.
Cucumber-JVM pin `f71480f`, module `calculator-java-junit-jupiter` (14,760 B):
3 features / 8 scenarios / 8 passed, 36 step rows + 18 hooks, 18 attachments
498 B, report 96,017 B, static 77,466 B, one `@foo` row 6/0/0 (a duplicate tag
on one scenario dedupes). Every case: Chromium at 1440x900, 390x844 and
320x700 at 200 % text, print media and static; one `<main>`, no console or page
error, no http(s) request, no page-level horizontal overflow; the named
focusable tag region appears only with a tag panel, the panel is visible in
print and the table scrolls inside the wrapper at 320 px. No host exceeds 50
tags, so the cap sentence is correctly absent; unit and e2e cover that path.
The first pass ran on the pre-fix tarball (680,584 B, SHA-256 `8705B2AD...`);
the final pre-release tarball (`tolkira-0.6.1.tgz`, 680,642 B, SHA-256
`A1CB4936CE6D39A89E1DC9D3A03C958119CAB07D847841843B4D227222086EAC`) was
re-rendered for all seven inputs: every report matches the validated file except
the intended `tbody ` selector (+12 B) and the self-reported report size, and
the untagged reports are byte-identical. Limits: Chromium only, print checked by
media emulation, host suites not re-run.

**Approved exception - producer payload (2026-11-25).** The display-URI rule is
scoped to the URIs Tolkira renders itself. Two rows miss the literal "no local
user name in report/JSON/copied text" wording only through text the producer
wrote: the Cucumber-js failure stack (local user segment and
`C:\Users\<user>\...\steps.js:18:9` in the HTML error block and `data-search`,
the `--json` step message, the CI Markdown and the copied failure text) and nine
PetClinic `system-out` lines (`started by <user> in C:\Users\...`) copied into
attachment bodies. Both exist in the 0.5.1 and 0.6.0 reports, and the display
URIs themselves are clean. The maintainer approved the limit for 0.6.1 on
2026-11-25; `SECURITY.md` and `docs/LIMITATIONS.md` state it and B-068 tracks an
opt-in redaction mode. Apart from that payload, every host row passed.

**Final 0.6.1 artifact check (2026-11-25).** A clean export of the release-prep
commit (`7c32d41`) contains no `dist/`; `npm ci`, `npm run build` and
`npm pack` produced `tolkira-0.6.1.tgz` with 81 entries, 658,026 B and SHA-256
`3867F9AD5CACF8FAD142C7D04E8A460D989824C852D69CA382C4E0059FBEB4E0` (Windows
pack: Node 26.13.1, npm 10.8.2; the Linux CI pack hash will differ and is
recorded after the tag). A global install printed `0.6.1`, `--help` started with
`Usage: tolkira`, and the legacy `minimal.json` fixture rendered a 66,362 B
report containing `Minimal feature`. The tarball carries `dist/cli.js`,
`dist/index.js` and their type declarations, and no tests, fixtures, scripts,
openspec or lock file. The five required host rows above were run on the
pre-release tarball from `c791898`; `git diff c791898..HEAD -- src scripts
test/fixtures` is empty and the package manifests differ only in the version
literal, so those rows stand as this release's host evidence. No host row was
re-run on the 0.6.1 literal. The publish job now builds before it packs; the
workflow test fails if that step is missing or moved after `npm pack`.

## Release rule

Before a tag, stage or publish:

- run every required host row;
- record the host, pin, artifact and result in this page;
- a red host blocks the release or gets a written exception approved by the
  maintainer;
- re-run the rows affected by the release's changes, not only the happy path.

The same rule applies to a large feature touching an adapter, the report shell,
print, PDF, email or the compatibility shim.

**S28 pre-tag hardening host-row smoke (2026-12-24, tasks 29.2/29.3).**
Rebuilt candidate CLI (`dist/cli.js` from commit `005616e` with `markdown-it`
15.2.1 from `1c91553`, then `npm run package:check` rebuilt cleanly) exercised
against the same pinned native inputs in `%TEMP%\tolkira-0.8.0-host-row1`..`row5`
(reused, not re-captured). All outputs live only in
`%TEMP%\tolkira-s28-hosts` and are not committed.

| Row | Input (reused pin) | CLI result | Default HTML B | Counts / attachments |
| --- | --- | --- | --- | --- |
| 1 | story `artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json` | exit 0, `--json --details` | 99,715 | 1 feature / 3 scenarios (2 passed, 1 failed), 12 steps, 1 attachment (5,234 B); no local-path leak |
| 1b | group dir `artifacts\group-mode\` | exit 0 | 118,414 | 2 / 4 (3 passed, 1 failed), 16 steps, 2 attachments (10,468 B) |
| 1 shim | group dir via compat shim (`generate`, host metadata/options) | exit 0 with expected ignored-option warnings | 118,826 | sidecar `<output>.json` 21,579 B, deep-equal to the pinned old-reporter sidecar (apart from trailing LF), 2 / 4 counts |
| 2 | `cases\cucumber-js-json\input\out.json` (legacy) | exit 0 | 81,541 | 1 / 2 (1 passed, 1 failed), 5 steps, 2 attachments (140 B) |
| 2b | `cases\cucumber-js-ndjson\input\out.ndjson` (Messages) | exit 0 | 81,859 | same counts; default `--json` summaries byte-identical to legacy |
| 3 | `report-check\playwright.json` | exit 0 | 291,727 | 3 / 123 (121 passed, 2 skipped), 236 steps, 4 attachments (161 B) |
| 4 | `host\target\surefire-reports` (18 XMLs) | exit 0 | 286,829 | 20 / 79 (77 passed, 2 skipped), 79 steps, 28 attachments (69,184 B); zero-test Postgres XML renders no feature |
| 5 | `input\cucumber.json` (Cucumber-JVM) | exit 0 | 103,948 | 3 / 8 passed, 54 steps, 18 attachments (498 B) |

CI-safe metadata check: `test/fixtures/messages/ci-full.ndjson` with
`--out --json --details` exited 0, `environment.ci.url` and the HTML header
`href` both `https://github.com/acme/tolkira/actions/runs/42`; a temp copy of
`ci-url-only.ndjson` with `meta.ci.url = https://user:pass@ci.example.com/secret`
exited 0, omitted `environment.ci.url` and rendered no `href`/secret/domain in
HTML (its sanitized `ci.name` was empty, so the CI header row was omitted; the
full escaped-name / safe-name row matrix is covered by
`test/s28-ci-url-parity.test.ts`). Limitations: host suites, Maven and Docker
were **not** re-invoked; the pinned native host inputs were reused. No dedicated
host browser/screenshot matrix was re-run for S28 (the full local browser gate
`npm run test:e2e` passed Chromium, Firefox and WebKit: 721 passed / 20 skipped
/ 0 failed, 3.7 min, on this Windows host). Row 3 still has no retried attempts
in its pinned input. Packed candidate: `npm run package:check` exit 0 (100
entries, publint/attw pass); plain pack with npm 12.2.3 and local npm 10.8.2
both **883,930 B**, SHA-256
`e64ee8dc2ac07dc49cdb5cdbd9227214d6d6af653a09330f30651e496c88d729`, 100
entries; full evidence in
[`s28-evidence.md`](../openspec/changes/ci-gate-agent-model/s28-evidence.md).

**S28 packed-tarball five-row host verification (2026-12-24, task 29.4).**
Re-verified all five rows against the **installed packed `tolkira-0.9.0.tgz`** from
clean `git archive 1331f86` export (packed and installed with release npm
**12.2.3**, tarball **883,930 B** / 100 entries / SHA-256 `e64ee8dc2ac07dc49cdb5cdbd9227214d6d6af653a09330f30651e496c88d729`,
`package:check` green). Installed prefix resolved `markdown-it` **15.2.1**
from npm. All five rows ran the installed packed CLI and produced **byte-identical
HTML and `--json` summaries to the S20-C packed baseline** (and summaries
deep-equal to 0.8.0): row 1 story 99,715 B and group 118,414 B (shim CJS + ESM
working, shim HTML 100,299 / 118,883 B, sidecar 21,579 B byte-identical to S20-C
and JSON-deep-equal to old reporter apart from one trailing LF), row 2 legacy
81,541 B and Messages 81,859 B (2,191 B summary byte-identical), row 3 Playwright
291,727 B, row 4 Surefire 286,829 B (zero-test Postgres renders no feature), row
5 Cucumber-JVM 103,948 B. Also verified on the installed package: `markdown-it`
15.2.1 link `rel="noopener noreferrer nofollow"`, image alt-text-only (no
`<img`) and escaped `<script>`; `--fail-on failed` exit 3 on failing hosts and
0 on non-matching with manifest `gate` flag; `--details --manifest` and
`--ci generic` smokes green. Limitations as above (host suites, Maven and
Docker not re-invoked, pinned native captures reused; no extra packed host
browser/PDF/email matrix since all HTML bytes are byte-identical to S20-C).

**S28 task 29.5 gate-fixer re-pack and host re-check (2026-12-24).** After the
linear `rootPattern` fix (`97a2f24`, CodeQL #102), the rebuilt `dist/cli.js`
was re-run on the same pinned host inputs (`%TEMP%\tolkira-0.8.0-host-row1`..`row5`,
outputs only in `%TEMP%\tolkira-s28-29.5-hosts`): all seven variants exited 0
with **byte-identical HTML and default `--json` summaries** to S20-C/S28
(`99,715`, `118,414`, `81,541`, `81,859`, `291,727`, `286,829`, `103,948` B).
`npm run package:check` green (100 entries, publint/attw pass); plain host-npm
10.8.2 pack **884,259 B**, 100 entries, SHA-256
`d03c7f02fe8316229dd3f382acfec11c4b7f0526b7d15cfec676d1cae0618503` (host
suites, Maven and Docker not re-invoked; full evidence in
[`s28-evidence.md`](../openspec/changes/ci-gate-agent-model/s28-evidence.md)).

**S28 slim-tarball re-pack and host re-check (2026-12-24, tasks 29.6/29.7).**
After excluding dev-only `dist/*.map` source maps from `package.json` `files`, a
clean `git archive` export packed with npm 12.2.3 and host npm 10.8.2 measures
**416,590 B / 97 entries / SHA-256
`149aacca47d33a59fc1464ed3e6a82fdfb86f07de5f3cc3eb37563b60063908e`**; installed
packed CLI/API reproduced byte-identical HTML and summaries on all five pinned
host rows and installed `dist/` has 78 files with no `.map`; `package:check`
green (publint/attw). Limitations as above; evidence in
[`s28-evidence.md`](../openspec/changes/ci-gate-agent-model/s28-evidence.md).

**0.9.1 dependency slice (2026-12-24, commit 03a448b).** Slice C of
`report-ux-091-patch` changes dependency pins, the optional PDF peer guidance
text and Dependabot policy; no input-adapter logic, report markup, CSS or
client script changed in this slice. The control is the direct parent commit
`90aa185`, built from its own lockfile in a detached temporary worktree
(`npm ci`, `npm run build`): Playwright 1.65.1 and fast-xml-parser 5.12.1 with
fast-check 4.11.1. Slice C uses Playwright 1.66.1, fast-xml-parser 5.12.2 and
dev-only fast-check 5.0.1. Built `dist/cli.js` and `dist/index.js` differ from
the parent only in the `INSTALL_GUIDANCE` string (`playwright-core@^1.65.0` ->
`playwright-core@^1.66.0`, same byte length). Host: Windows 11 Pro 10.0.26300,
Node v26.15.1, npm 12.2.3, Playwright 1.66.1 / Chromium 161.0.8219.4.

Prerequisite and reuse disclosure: Docker CLI 29.10.2 is installed but the
Docker Desktop daemon is not running (`npipe` unavailable) and `mvn` is not on
PATH (Java Eclipse Adoptium JRE 25.0.5 is present). The pinned PetClinic host
Java suite was therefore not re-executed through Docker/Maven. The pinned
`spring-projects/spring-petclinic` `500158f732419217507c7656904b8e6aa1bcc0d6`
Surefire `TEST-*.xml` corpus already on disk from the prior pinned host run
(18 XML files / 940,097 B; zero-test `PostgresIntegrationTests` XML present)
was reused unchanged for an isolated dependency control comparison. The
Slice C gate already ran the full Playwright 1.66.1 browser suite locally
(850 passed / 20 skipped on Chromium, Firefox and WebKit); the rows below add
the targeted Chromium report and optional PDF peer checks. Host outputs,
scripts and screenshots live only in `%TEMP%\tolkira-091-slicec-*` and are not
committed.

| Row | Host pin | Result |
| --- | --- | --- |
| 4 — JUnit XML (`fast-xml-parser` 5.12.1 -> 5.12.2 control) | Spring PetClinic `500158f732419217507c7656904b8e6aa1bcc0d6`, reused Surefire directory (18 XMLs, 940,097 B) | **Pass.** Parent `90aa185` and Slice C `03a448b` on the same directory both exit 0 with empty stderr/warnings, 20 features / 79 scenarios (77 passed, 2 skipped) / 79 step rows and 28 attachments / 67,797 B; the zero-test Postgres XML renders no feature and appears in neither HTML nor JSON. `--json` summary 44,086 B, SHA-256 `8088f8b49549d120efe6a0f670eabea78c5f38836604fbc36c4e14dad6fa3c1e`; default HTML 285,937 B, SHA-256 `1e9a178c1ad6a0226115f320e2143dbe6e63c0f04cf7393e107d0749a4035a90`. Both are byte-identical between parent and Slice C. |
| Optional PDF peer (`playwright-core@1.66.1`) | Temp host with `npm i -D playwright-core@1.66.1` and `npx playwright-core install chromium-headless-shell`; fixture `test/fixtures/legacy/screenshot.json` | **Pass.** Built Slice C `dist/cli.js` run from the host cwd exited 0 and wrote a valid `%PDF-1.4` file (138,157 B). An isolated copy of `dist/` with no `node_modules` run from the same host cwd also wrote 138,157 B through the cwd `playwright-core` fallback. The same isolated copy run from a directory tree without `playwright-core` exited 1, wrote no PDF, and named `In your project: npm i -D playwright-core@^1.66.0` plus the full install guidance on stderr. |
| Baseline/filter report sanity on Playwright 1.66.1 Chromium | Row 2 `@cucumber/cucumber@13.3.0` artifact `test/fixtures/legacy/cucumber-js-13.3.0.json` as current run against `cucumber-js-7.3.2.json` summary (1,478 B) as baseline | **Pass.** Parent and Slice C baseline reports are byte-identical: summary 1,811 B, SHA-256 `5acadacfb7b30b15b64b8b382bf1f69e976cc68d6b39293acb9885134e3c1a5d`, HTML 84,251 B, SHA-256 `2ea4331b08193b89a4f86e26e8caa18c9ee921aa5b87b0ea2f59fc6761842d04`; counts 1 feature / 2 scenarios (1 passed, 1 failed), baseline 1 still failing / 1 other. Chromium 161.0.8219.4 (Playwright 1.66.1) headless at 1440x900, 390x844 and 320x844: Baseline `<select data-change-filter>` options `all`/`new-failure`/`fixed`/`changed`; selecting `new-failure` hid `#incident` (the still-failing row does not match) with 0 visible scenario rows, selecting `all` restored both rows and `#incident`; 0 page errors, 0 console errors, 0 non-file requests; `scrollWidth` 1425 <= 1440, 375 <= 390 and 305 <= 320 (no horizontal overflow). |

Package and SBOM: `npm run package:check` passed (97 tarball entries, 0 `.map`,
publint --strict and attw green); the Slice C tree packs locally to 417,960 B
(SHA-256 `c532b4caa3ad913731d3407453002a5248332026cb3a5c55ae7e018b7d1aede1`).
`npm sbom --sbom-format cyclonedx --omit=dev --package-lock-only` (output in
`%TEMP%\tolkira-091-sbom.cdx.json`, CycloneDX 1.5) lists 16 components:
direct `@cucumber/messages@35.0.0`, `fast-xml-parser@5.12.2`,
`markdown-it@15.2.1`; transitive `@nodable/entities@3.1.0`, `anynum@1.0.1`,
`argparse@3.0.4`, `entities@8.1.0`, `fast-xml-builder@1.3.4`,
`is-unsafe@2.0.4`, `linkify-it@6.1.2`, `mdurl@2.1.0`,
`path-expression-matcher@1.6.2`, `punycode.js@2.3.1`, `strnum@2.5.1`,
`uc.micro@3.0.0`, `xml-naming@0.3.1`. There are 0 dev components
(`fast-check`, `playwright-core` absent); `git diff --exit-code package-lock.json`
and `THIRD-PARTY-NOTICES.md` stayed clean. As an extra default-report control,
`test/fixtures/legacy/happy.json` HTML (96,422 B, SHA-256
`d3a15cebc5ddc069224d4d4f5a433d9dfcfeb7ec32638d27ed5c5327561fcb00`) and summary
(8,041 B, SHA-256
`d531c4067defb313f93f25cf4c22081324138f72a603ceed23e746d3c77c1a62`) are also
byte-identical. Limits: host Java suite not re-executed via Docker/Maven (daemon
stopped, Maven absent), pinned Surefire corpus reused; PDF and browser checks
are targeted Playwright 1.66.1 Chromium smoke runs, not a packed-tarball host
matrix; the next release still reruns the full five-row matrix.

## 0.9.1 pre-tag release-candidate matrix (2026-12-24, commit b769e71 / candidate tarball SHA be9a59086f65ffe079c8ec6f87294019fd043fea0f8d57e125ecd9e7077a987d)

Candidate commit: `b769e71bfc78caf545b725d0d60d1f8ba455c57a` (`main`, clean
tree; no `v0.9.1` tag, release, push or npm change by this run). Environment:
Windows 11 Pro 10.0.26300, Node v26.15.1, npm 12.2.3, Playwright 1.66.1 /
Chromium 161.0.8219.4. Temp root `%TEMP%\tolkira-091-matrix-20261224` (outputs
and scripts not committed). Packed candidate: `tolkira-0.9.1.tgz`,
**418,338 B**, SHA-256
`be9a59086f65ffe079c8ec6f87294019fd043fea0f8d57e125ecd9e7077a987d`, **97
entries**, **0 `.map`**, unpacked 1,477,850 B; `npm run package:check` PASS
(publint `All good!`, attw green), `npm run release:housekeeping` PASS (97
entries, 418,338 B, 1,202 tracked files), `npm run hygiene` PASS (1,202 tracked
files, 989 commits). Published control from `npm pack tolkira@0.9.0`: 416,596
B, SHA-256
`3272bd096d9971e7f05a62847aa24ed3e2b68b5dbe17dc6d079b695e2f39fa72` (matches
expected), 97 entries, 0 `.map`.

Two isolated sandboxes (`ctrl/`, `cand/`) installed only the respective packed
tarball with `npm install <tgz> --ignore-scripts --no-audit --no-fund` (17
packages each). `--version` printed `0.9.0` vs `0.9.1`; both installed
`fast-xml-parser@5.12.2` (0.9.0's `^5.12.1` range also resolved to 5.12.2
today), `@cucumber/messages@35.0.0`, `markdown-it@15.2.1` with identical
transitive versions (`@nodable/entities` 3.1.0, `anynum` 1.0.1, `argparse`
0.3.5, `entities` 8.1.0, `fast-xml-builder` 1.3.4, `is-unsafe` 2.0.4,
`linkify-it` 6.1.2, `mdurl` 2.1.0, `path-expression-matcher` 1.6.2,
`punycode.js` 2.3.1, `strnum` 2.5.1, `uc.micro` 3.0.0, `xml-naming` 0.3.1).
`playwright-core@1.66.1` was absent during the non-PDF matrix and installed
into both sandboxes only afterwards for the PDF checks; runtime deps unchanged.

Pinned inputs were copied identically into both sandboxes under `inputs/` (46
files / 1,208,286 B, aggregate SHA-256
`640a64e939f4a2d89e7015da2130d8d24ff57fce0f4d81c7ce26f1fd456dd664`); host
suites, Maven and Docker were **not** re-executed (Docker CLI 29.10.2 present
but daemon unreachable at `npipe:////./pipe/dockerDesktopLinuxEngine`; `mvn`
absent). The pinned native corpora reused on disk were:

| Row / case | Host pin (verified) | Input path and bytes / SHA-256 | Counts |
| --- | --- | --- | --- |
| 1 story | `adessoSE/Seed-Test` `ce2cad890bfda23f49cb9b2c47182f49df846f20` (both local clones) | `host061\seed-test\artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json` 9,782 B / `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` (identical copy in `host-java-0.5.1`) | 1 feature / 3 scenarios (2 passed, 1 failed) / 12 steps / 1 attachment 5,234 B |
| 1 group | same | `host061\seed-test\artifacts\group-mode\` 2 JSONs, 17,989 B, aggregate `ffc9453bd0a484e2e896c303c217e4ee8846527965d6cea30f6944d00c101d8b`; `assets\fail-5234.png` 5,234 B copied | 2 features / 4 scenarios (3 passed, 1 failed) / 16 steps / 2 attachments 10,468 B |
| 2 legacy | official `@cucumber/cucumber@13.3.0` (`host061\node\cucumber\host\node_modules\@cucumber\cucumber\package.json` = 13.3.0) | `host061\node\cucumber\host\out.json` 3,156 B / `bb5d3bd6a0d7f3fac3d72dbab820f7e2724a6cf0725acdc3789dba52fd5bc799` | 1 feature / 2 scenarios (1 passed, 1 failed) / 5 steps / 2 inline PNGs 140 B |
| 2 Messages | same | `host061\node\cucumber\host\out.ndjson` 9,742 B / `f15f3acd9ba7834e51eb0a436b0840486be749fd8fb4bf70cccd4291ba08d46b` | same counts; no-details summary `2,091 B`, SHA-256 `c10cfe87ecb5f4e2d744e86623ced5527c54c64b42a00e9f31291ca13a2ae650` (byte-identical to legacy) |
| 2-alt legacy | official `@cucumber/cucumber@13.3.0` (`cucumber-host-13.3.0\node_modules\@cucumber\cucumber\package.json` = 13.3.0) | `cucumber-host-13.3.0\out.json` 2,053 B / `1eeb1b7124ed1b5677d4be51ac6c45a57b4900494def1c91ce882a66021470b8` | 1 feature / 2 scenarios (1 passed, 1 failed) / 2 steps / 2 inline PNGs 136 B |
| 2-alt Messages | same | `cucumber-host-13.3.0\out.ndjson` 6,174 B / `5413c80bf5fe53e4c7cc9910dd8f0c3f9a3b804869c1748ca788b30092b0ad38` | same counts |
| 3 Playwright | `debs-obrien/playwright-movies-app` `5d2cdf08e12a454132b6c86b3f72718d257ca460` (`pw-movies-host` clone HEAD and JSON `config.metadata.gitCommit.hash`; host Playwright 1.62.1) | `host061\node\playwright\playwright.json` 192,551 B / `c706c186c6a162d40c733c4d70acdfbd2f9c1d3a3da57263c8c1865be7a92225` (only 123-test JSON on disk) | 3 features / 123 scenarios (121 passed, 2 skipped) / 236 step rows / 4 attachments 161 B |
| 4 JUnit XML | `spring-projects/spring-petclinic` `500158f732419217507c7656904b8e6aa1bcc0d6` (`host-petclinic-0.5.1\petclinic` HEAD) | `host-petclinic-0.5.1\petclinic\target\surefire-reports\` exact dir: 18 `TEST-*.xml` (940,097 B) + 18 `.txt` = 36 files / 946,919 B, aggregate `222a60853592f08b8ad378ea3a15791b8f1dfd7d0d4dd8f83c4f94394968115a` | 20 features / 79 scenarios (77 passed, 2 skipped) / 79 steps / 28 attachments 67,797 B; zero-test Postgres renders no feature |
| 5 Cucumber-JVM | `cucumber/cucumber-jvm-examples` `f71480fba12239cc10c8d1a87fab69cfcf31686c` (`host-java-0.5.1/cucumber-jvm/host` and `jvm-host` HEADs), module `calculator-java-junit-jupiter` | `host-java-0.5.1\cucumber-jvm\host\calculator-java-junit-jupiter\target\cucumber.json` 14,686 B / `7056b39df94c38a7fc75897a03eb75840bb2a47a449ce1e2e39f9c4dc02bc064` | 3 features / 8 scenarios (8 passed) / 54 results (36 steps excl. hooks + 18 hooks) / 18 attachments 498 B |

The historical S4 `out.json` 3,302 B / `out.ndjson` 9,974 B corpus is not on
disk; the newer official 13.3.0 capture (`host061`, 3,156 / 9,742 B) matches the
documented host counts (5 steps / 140 B) and was used for Row 2, with the older
`cucumber-host-13.3.0` capture (2,053 / 6,174 B) run as a supplementary variant.
Seed-Test supplies legacy JSON with inline base64 PNGs (no Seed-Test NDJSON on
disk); Cucumber Messages with attachments is covered by Row 2 `out.ndjson`.

For every case, both sandboxes ran the installed packed CLI from the sandbox cwd
with identical relative inputs: `--out out/<case>/report.html --json --details
--ci markdown --ci-out out/<case>/ci.md --index out/<case>/report.md` (the
agent Markdown artifact index is `--index`; there is no `--markdown` flag),
plus `--static --out out/<case>/static.html`. All exits 0, empty stderr.

| Case | Summary JSON (`--json --details`) = ctrl/cand bytes / SHA-256 | CI MD / index MD | Static HTML bytes / SHA-256 | Default HTML ctrl -> cand B | Normalized HTML |
| --- | --- | --- | --- | --- | --- |
| row1-story | 3,675 B / `dee780a791bebefbe9f8605214ec907145b86bbe931eddc86a137b663ff0ae76` | 512 B / 594 B, identical | 77,223 B / `de2a2acb40f250a452aed23bd6c016b01a86988ace081c5af22f606803672b02` | 99,715 -> 100,209 | identical (`2e372811f93f2e4cd7b4d4878b6908fe8df3d8cf9ac6f46147224dd9cfa9f026`) |
| row1-group | 4,641 B / `9b2cefbe764569a89be61512962a357f4f72b3d80183a56a94e310d5cc38af3a` | 513 B / 595 B, identical | 95,689 B / `d3f490b0c72f2a10383d598173073ebda5da1692418577688213f9d03fbd98ad` | 118,414 -> 118,907 | identical (`e9901aadd308cc4e9268f8e19c3da4af35156969d449324c6e2da496d6ddc1b6`) |
| row2-legacy | 2,250 B / `533aaf2e6ecbdcfe471d49de0ef27956bb1d39dd45c7dfd30e063b098ec4fd21` | 612 B / 694 B, identical | 58,766 B / `fb0ead3cae9147b3794c40307ba64a1ca6df07891c449cbba1373033703522e3` | 81,081 -> 81,574 | identical (`df7493cc46e25dd1e4ca1f5a0e34b321bad01c2959ced2f90f5f030978eb96c3`) |
| row2-messages | 2,482 B / `49cb79a3dbbacdbd11ec076c1c0eedbb3fa1b42a96252ad1524957889aec39a1` | 612 B / 694 B, identical | 59,084 B / `254f7ed6aab610ee49c948aede01cd392fab4ae3fd2709d5444f51b5d433fe2f` | 81,399 -> 81,892 | identical (`e8a1687a40dafba60a3b0b3a82325ae523fd8df1589cac6936e6df8ed8624424`) |
| row2-alt-legacy | 1,751 B / `e9ad3d1ead674068ac676533bbf611fc20196876793935b262afe098264c0e9b` | 586 B / 668 B, identical | 57,767 B / `fe4a948f79ba68c3da5af9629e3a764573f9394512542844a170b747a4b5ab6a` | 80,058 -> 80,551 | identical (`db49ef9b089dd1fe6f6a79301e028e191776d8ca4e67584be264db34d31a77ff`) |
| row2-alt-messages | 1,983 B / `7062621d1b163b0c76cde3a060fc90d6d7f8f04bd0390717a527bb790a25240c` | 586 B / 668 B, identical | 58,085 B / `13c6bc058baf768c3db15551dda0b57f03126624b469cedebaba908ca6d1212c` | 80,376 -> 80,869 | identical (`9e67720a5b0f948df8c2a62e310cebfcfb4b912c39eba1bd9bccaf5dcebb0e5f`) |
| row3-playwright | 87,152 B / `776ffece125c462a0a0f1e97d2037b8969c78f91af54b3fc01685ab18779ebc5` | 483 B / 565 B, identical | 270,246 B / `ab8b796e6f6ccdb28c9f48ea5217a2c07807c6b19f4b5235b21ab61459eba506` | 291,734 -> 292,227 | identical (`fd73843a9871602c38861aa8f5f739301fa672df39c159109b0be6aa1aaad633`) |
| row4-junit | 44,201 B / `3a50b6470ce41ae0203eb2219f76ff256a9d542b7269c0c93afa5f7fbf3b3cc5` | 541 B / 623 B, identical | 264,323 B / `9084d22ab0377b0eaad576bfb83d4933e2cb43f9cf44c57e6959c2bb16ccdc12` | 285,444 -> 285,937 | identical (`39219e76110ebfd4ed5617f3b425e3e6f28b049f40dd3f472a0011d15d67193f`) |
| row5-cucumber-jvm | 11,416 B / `9a4308ef7b58893332e24616ac3d16e4abd0778dd9062cead46bc4fdd146302a` | 342 B / 424 B, identical | 82,405 B / `fcfd5c5de6dc37a9215132c83eef8e75982a5447f41e58a1cf717af4956ac233` | 103,915 -> 104,408 | identical (`ea9bdb6d6023d6332c64cb6d1a3fa4115afd44723e0b244547ae075bf2cfe573`) |

- Summary JSON, CI Markdown, agent Markdown (`--index`) and static HTML are
  **byte-identical ctrl vs cand for all 9 cases**; no summary diff exists.
- Default HTML differs only by the intended 0.9.1 client script, its CSP
  `script-src` hash and the derived `Report HTML` size footer: the inline
  client script grows 17,016 -> 17,509 B (+493 B; candidate script SHA-256
  `556a77377612dc94b0a6ecb3948ec82c4708c27fa663608f43d45c1441c5304f`), the CSP
  hash changes `sha256-qTmZy3lmdPnCbuDdAdFWJcezJ/nnu4ITSTfIx9JD37w=` ->
  `sha256-aNEKIH4bUZIYrMaPzcMjTkBJyrqkrjM4ctOYJFHEVgQ=` (baseline script hash
  unchanged), and `<dt>Report HTML</dt><dd>N bytes</dd>` updates. After
  normalizing exactly those three pieces all 9 normalized reports are
  byte-identical (row1-story is +494 B total because its footer crossed from
  five to six digits).
- Chromium smoke on all 9 `cand` reports (repo `playwright` 1.66.1 / Chromium
  161.0.8219.4): **9/9 PASS** - 0 page errors, 0 console errors, 0 non-file
  requests, count checks match each summary (`data-total`, scenario rows,
  feature headings, status filter counts, meta features/scenarios), no
  horizontal overflow at 320 px (`scrollWidth` 305 <= `clientWidth` 320;
  desktop 1425/1440).
- PDF with `playwright-core@1.66.1` in both sandboxes: Row 2 legacy ctrl
  116,885 B / cand 116,886 B and Row 4 ctrl 361,104 B / cand 361,102 B; all exit
  0, empty stderr, non-empty valid `%PDF-1.4` files (byte differences from
  Chromium metadata/IDs and size-footer digits).

Disclosure: host suites, Maven and Docker were not re-executed; the pre-existing
pinned native host input corpora were reused (full five-row host-suite execution
is documented historically above). This is a packed-tarball 0.9.0-vs-0.9.1
comparison, not a fresh producer run. Row 3's pinned input has no retried
attempts (retry labels covered by the e2e fixture gate). Full pre-release audit
evidence is in
[`release-gate-evidence.md`](../openspec/changes/report-ux-091-patch/release-gate-evidence.md).

## Container smoke (2026-12-30, commit `bced563`)

This is a container-host verification record, not a producer host row. The
`Container smoke` workflow_dispatch run
[`52842081387`](https://github.com/Silasoa/tolkira/actions/runs/52842081387)
(`container-smoke` job `163578063002`) completed green on commit
`bced5630ed44e46d1a1a2f397044ddf6ce069dca`. The push-triggered run
[`52842054124`](https://github.com/Silasoa/tolkira/actions/runs/52842054124)
was created for the same commit and started, then was cancelled as superseded
by the newer workflow_dispatch run under the workflow's shared concurrency
group `container-smoke-${{ github.ref }}` (`cancel-in-progress: true`); the
dispatch run is the green evidence.

- Tarball: `/tmp/pack/tolkira-0.9.2.tgz`, **105 entries** from the workflow log
  (`package:check`); **0 `.map`** is enforced by `verifyPackList` and
  `test/fixtures/build/parity.json`. The standalone workflow does not print or
  upload a digest. The same-commit local Docker Desktop pack was 411,350 B with
  SHA-256
  `31f91a4b2b6b78d0b0256f20a646c3a596dc98ec5f3b6d6ba9a02b09df914497`.
- Local control run (2026-12-30T22:17:29+01:00, Windows 11, Docker Desktop
  29.10.2 Linux engine; temp outputs not committed) passed the same commit and
  tarball with identical versions and exit results, and removed its named
  volumes.
- Workflow environment: `ubuntu-latest` GitHub-hosted Linux runner; the
  `workflows` job of CI run `52842054063` passed actionlint 1.7.12 + zizmor
  1.33.1 (that CI run's overall conclusion was failure on the pre-docs check
  jobs). Non-PDF and no browser or Chromium engine is installed, launched or
  required. Only the install container has network access (`npm install`);
  every verification container runs with `--network none`.

| Image digest | Node | npm | legacy-minimal | messages-all-statuses | junit-basic | Messages `--fail-on failed` |
| --- | --- | --- | --- | --- | --- | --- |
| `node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400` | v22.24.0 | 10.9.9 | exit 0 | exit 0 | exit 0 | exit 3 |
| `node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e` | v22.24.0 | 10.9.9 | exit 0 | exit 0 | exit 0 | exit 3 |

Each default fixture run exited 0, wrote non-empty HTML containing its fixture
marker and emitted a schema-2 summary matching the pinned legacy/Messages/JUnit
counts; the Messages `--fail-on failed` run exited 3 after writing non-empty
HTML and JSON. Evidence details:
`openspec/changes/archive/2026-12-31-container-install-smoke/gate-evidence.md`.

## Email metadata host-row check (2026-12-30, `email-metadata` B-025 / #48)

**`email-metadata` (opt-in email metadata block) host-row check (2026-12-30,
implementation tree `6614228` plus the S19 catalog-count guard update; built
`dist/cli.js`).** All five required rows were checked on the built CLI with the
pinned 0.8.0 host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker were not
re-invoked; evidence root `%TEMP%\tolkira-email-metadata-hosts`, outputs,
script and `results.json` not committed; built CLI, not a packed tarball; full
packed matrix at release). Six input variants were checked: row 1 story JSON
(`artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json`, 9,782 B /
`6bf46802…`), row 2 legacy `cases\cucumber-js-json\input\out.json` (3,302 B /
`6a76cacc…`) and Messages `cases\cucumber-js-ndjson\input\out.ndjson` (9,974 B
/ `765ba504…`), row 3 Playwright `report-check\playwright.json` (234,816 B /
`03ecec3b…`), row 4 Surefire directory `host\target\surefire-reports` (18
`TEST-*.xml`, 938,743 B) and row 5 Cucumber-JSON `input\cucumber.json` (14,774 B
/ `186394cc…`). Fixed clock `2026-11-20T09:30:00.000Z`, title `Host email`,
explicit `--meta` entries `Branch=main`, `Build=42`, `PR=17`,
`Link=https://example.test/build/42`, `Hostile=<b>Build</b> & "q"` and
`<i>Tag</i>=x & y`. All six variants passed (`row1-story` through
`row5-cucumber-jvm` `result: OK`): default CLI emails matched installed
`tolkira@0.9.2` (`sha512-i1LB3u…`, shasum `4546dd58…`) `renderEmail`
byte-for-byte (row 1 4,929 B `6c807ba6…`; row 2 JSON/NDJSON 4,963 B
`b6b4a9c8…`; row 3 4,699 B `8a43b7ee…`; row 4 4,697 B `24c37590…`; row 5
4,476 B `17ae046c…`), as did candidate API default, `includeMetadata: false`
and empty `{}` paths. `--meta` without `--email-meta` and `--email-meta` with no
`--meta` left email bytes equal to default; opted-in emails added one
`Metadata`/`Metadaten` block between metrics and failed list (row 1 5,937 B,
row 2 5,971 B, row 3 5,707 B, row 4 5,705 B, row 5 5,484 B; post-CI-fix
conditional wrap style included) with ordered
escaped plain rows, hostile key/value escaped, http(s) plain text with no
links, no script/image/attribute, under 100 KB, CLI equal to API for en/de,
valid `--email-errors --email-limit 1` composition, identical report and
`--json` stdout with vs without `--email-meta`, German label `Metadaten` with no
English `Metadata`, and row 1 with `GITHUB_ACTIONS`/`GITHUB_REF`/`BUILD_NUMBER`/
`CI_COMMIT_BRANCH` sentinels equal to default with no leaked sentinel.
Limitations: built CLI, not packed tarball; host suites/Maven/Docker not
re-run; inputs are reused pinned native corpora (English plus the German CLI
variant); host data has 0–1 failed rows, so multi-row/hostile behavior is
covered by unit/CLI/e2e tests; no host browser smoke for the new email files
(fixture e2e covers Chromium, Firefox and WebKit at 600/320 px and 320 px at
200% text). Evidence details: `openspec/changes/archive/2026-12-31-email-metadata/evidence.md`.

## Opt-in path redaction host-row and performance check (2026-12-31, `opt-in-path-redaction` B-068)

**`opt-in-path-redaction` (producer-text path redaction, B-068) host-row and
performance check (2026-12-31, built `dist/cli.js` from implementation commits
`87baf8d` + `b5a005d`).** All five required rows were exercised on the built
CLI with the pinned 0.8.0 host inputs reused from
`%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5`
(host suites, Maven and Docker were not re-invoked; evidence root
`%TEMP%\tolkira-opt-in-path-redaction-hosts`, outputs, script and
`results.json` not committed; built CLI, not a packed tarball; full packed
matrix at release). Six input variants were checked: row 1 story JSON
(`artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json`, 9,782 B /
`6bf46802...`), row 2 legacy `cases\cucumber-js-json\input\out.json` (3,302 B
/ `6a76cacc...`) and Messages `cases\cucumber-js-ndjson\input\out.ndjson`
(9,974 B / `765ba504...`), row 3 Playwright `report-check\playwright.json`
(234,816 B / `03ecec3b...`), row 4 Surefire directory
`host\target\surefire-reports` (18 `TEST-*.xml`, 938,743 B) and row 5
Cucumber-JSON `input\cucumber.json` (14,774 B / `186394cc...`). Host pins:
Windows 11 Pro `win32`/x64, OS release `10.0.26300`, Node `v26.15.1`, npm
`12.2.3`; producer pins as listed in the required-host table above. Fixed
clock `2026-11-20T09:30:00.000Z`, title `Host email`; each complete run wrote
`--out report.html --email email.html --json --ci markdown --ci-out ci.md
--index index.md --manifest manifest.json --history history.json`.

All six variants passed (`row1-story` through `row5-cucumber-jvm`
`result: OK`). Default options matched the measured pre-change baseline
(after `email-metadata`): report and email bytes equalled the saved B-025
default files byte-for-byte (`row1` report 100,197 B `aae91a02...`, email
4,929 B `6c807ba6...`; `row2` legacy report 82,022 B `1f78c8b7...` and
Messages report 82,340 B `45fab8ac...`, both emails 4,963 B `b6b4a9c8...`;
`row3` report 292,208 B `6d066cc6...`, email 4,699 B `8a43b7ee...`; `row4`
report 287,310 B `c16bb319...`, email 4,697 B `24c37590...`; `row5` report
104,429 B `e743f2ba...`, email 4,476 B `17ae046c...`), and default JSON
stdout, CI Markdown, index, manifest and history bytes equalled installed
`tolkira@0.9.2` (`sha512-i1LB3u...`, shasum `4546dd58...`) for every variant.
With `--redact-paths`: redacted report/JSON/CI/index contained zero
home/absolute path tokens (row 1 0→0, row 2 legacy report 2→0 and JSON/CI/index
1→0, row 2 Messages the same, row 3 0→0, row 4 report 28→0 with JSON/CI 0→0,
row 5 0→0; row 4's JUnit report text was the largest producer-path case and
all 28 tokens were shortened/de-homed); summary structured fields (counts,
attachments, names, URIs, features, tags, statuses, durations, step text),
report scenario names and index artifact links stayed identical; report bytes
changed only on-path variants (`row2` legacy 82,022→81,848 B, Messages
82,340→82,166 B, `row4` 287,310→286,123 B; rows 1/3/5 stayed byte-identical);
email without `--email-errors` stayed byte-identical to default;
manifest/history bytes stayed identical. With `--email-errors --redact-paths`,
row 2's failure snippet shortened its host path token to
`features/steps.js:16:9`, the raw `--email-errors` control carried the path
while the redacted email carried zero path tokens, and rows with no failed
scenario added no snippet. Playwright's existing default error scrub stayed
unchanged and the opt-in run stayed idempotent.
Limitations: built CLI, not a packed tarball for the host rows (separate
`npm run package:check` passed); host suites/Maven/Docker were not re-run;
inputs are reused pinned native corpora; host browser/PDF checks are covered by
the fixture e2e spec rather than host artifacts; path redaction is path-shape
only (no secret/OCR/media scrubbing).

Performance guard (temporary uncommitted `perf-guard.mjs` + esbuild bundle and
`perf-results.json` under the temp evidence root, Node `v26.15.1`, Windows
`win32`/x64, `--expose-gc`; no probe artifact committed): the pre-fixer probe
measured a single linear pass and no regular expressions; the final scanner
uses bounded deterministic linear passes (at most eight stabilisation passes
plus a verified sentinel fallback, at most about ten linear passes) and the
fixer pass measured 1.2 MB adversarial input at ~375 ms (`evidence.md`). Long
non-path prose 3.9 MB:
27.81–33.61 ms (median 31.65 ms), unchanged, RSS delta 3.9 MB. 100,000 path
tokens (2.5 MB in, 1.3 MB out): 265.76–291.67 ms (median 269.53 ms), RSS delta
82.3 MB peak RSS 161 MB. 5.76 MB mixed log input (60,000 line/token repeats):
397.81–404.93 ms, 4.14 MB output with zero raw tokens, RSS delta 13.7 MB. 2.32
MB malformed marker/unmatched-quote mix: 66.38–72.70 ms, RSS delta 4.7 MB,
idempotent. End-to-end built `renderReport` with a 4 MB text/log attachment
plus failing step path: 387.10 ms default (6,017,268 B HTML) vs 620.08 ms
redacted (4,397,220 B HTML, zero raw tokens; RSS delta 17.3 MB after GC), all
well below the 4 s test bounds and linear in input size.

Bundle growth (measured build, re-pinned in `test/fixtures/build/parity.json`,
including both task 5.2 fixer passes): `dist/cli.js` 495,783 → **510,935 B**
(+15,152 B, +3.06%; ceiling **521,153 B**), `dist/index.js` 422,955 →
**438,139 B** (+15,184 B, +3.59%; ceiling **446,901 B**), compat unchanged
`dist/compat/cucumber-html-reporter.js` **18,761 B** / ceiling **19,136 B** and
`.cjs` **300 B** / ceiling **306 B**. The parity fixture re-baselines the
current measured build with the standard floor(×1.02) ceiling; the second
fixer pass moved each consumer bundle +3,837 B (+0.76% cli, +0.88% index) over
the first fixer re-pin and stays under the **re-based parity ceiling only**
(521,153 / 446,901 B), not under the original +2% stop. The performance probe
above is the pre-fixer scanner snapshot (historical; no new probe committed;
the second fixer pass measured its own scaling in `evidence.md`; the
post-fixer host/perf end-to-end re-measure was accepted as a non-blocking note
with the trigger to re-run it at release).

**B-068 bundle-budget exception (approved 2026-12-31).** The original B-068
pre-change baseline was `dist/cli.js` 495,783 B and `dist/index.js` 422,955 B,
with floor(×1.02) +2% ceilings of 505,698 B and 431,414 B. The final measured
bundles are `dist/cli.js` **510,935 B (+3.06%, +5,237 B over the original +2%
ceiling)** and `dist/index.js` **438,139 B (+3.59%, +6,725 B over ceiling)**;
compat stays unchanged at 18,761/19,136 B and 300/306 B. Parity
`preChangeBytes`/ceilings now record the measured end sizes 510,935/521,153
and 438,139/446,901 per design D4. The maintainer explicitly approved this
measured bundle ceiling exception on 2026-12-31 via card `b068-bundle-budget`
("Ausnahme freigeben (Empfohlen)"); the change stays under the re-based parity
ceiling only, and the PCA blocker disposition is resolved by that user
approval. Measured need (public-safe): the internal `src/report/redact-text.ts`
leaf (594 TS lines) compiles to roughly 13–15 KB extra in both bundles and is
required for the approved opt-in free-text path scanner with structural
idempotence (bounded fixed-point closure, ≤8 stabilisation passes plus verified
sentinel fallback, max ~10 linear passes), separator retention, incremental
O(1) space continuation, and quoted/unquoted/UNC/`file:`/drive/apostrophe
handling; 1.2 MB adversarial input measures ~375 ms and stays linear, while
the flag-off path performs no scan and keeps default bytes unchanged.
Public-safe market comparison from the CMP review: the official Cucumber HTML
formatter, classic cucumber-html-reporter, MCHR, Allure and Playwright have no
equivalent opt-in free-text path redaction (Playwright only has an allowlisted
error-text scrub); details stay in the review evidence/public-safe summary.
Evidence details: `openspec/changes/archive/2026-12-31-opt-in-path-redaction/evidence.md`.

**`incident-panel-density` report-shell host-row check (2026-12-31, issue #43;
built `dist/cli.js`, not a packed tarball).** Host: Windows 11 Pro 10.0.26300,
Node v26.15.1, npm 12.2.3; browser smoke Playwright 1.66.1 / Chromium
161.0.8219.4. All five required host inputs were reused from
`%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5` (host
suites, Maven, Docker, shim sidecar and pack were not re-invoked; evidence root
`%TEMP%\tolkira-incident-density-hosts`; `run-host-check.mjs`, outputs, PDFs
and `results.json` not committed). Six input variants were checked with the
built CLI (`node dist/cli.js <input> --out ... --json`, plus `--static`,
`--locale de`, and each row's existing `--baseline` with `--ci markdown
--ci-out`): row 1 Seed-Test story JSON; row 2 `out.json` and `out.ndjson`; row
3 Playwright JSON; row 4 Surefire directory; row 5 Cucumber-JVM JSON; plus the
deterministic fixture `test/fixtures/messages/display-uri-s9.ndjson` (failed
incident with `session.log`) because the pinned host inputs contain no log
attachment. All passed (`ROW 1..5 OK`, fixture OK, zero failures in
`results.json`): every default/static/German summary JSON and baseline
summary/CI was byte-identical to the S26 hardening references (row 1 story
3,497 B, baseline 4,257 B/CI 698 B; row 2 JSON/NDJSON 2,191 B, baseline
2,504 B/CI 741 B each; row 3 73,582 B, baseline 74,539 B/CI 715 B; row 4
44,080 B, baseline 61,322 B/CI 3,042 B; row 5 11,166 B, baseline 11,934 B/CI
552 B); static/German summaries matched default. All six host variants and the
fixture carried shared `REPORT_CSS` 46,298 B with matching scripted CSP
hashes/directives (static `script-src 'none'`), the self-size label, the shared
scripted client markup, and static forms with no scripts/controls/wrappers
where every attachment disclosure is open. Incident-specific density evidence
applies only where an incident panel is present (rows 1, 2 and the
`display-uri-s9` fixture): compact incident summary plus `incidentCompact`
detail without repeated `.detailMeta` or summary error preview, omitted triage
lead reason, `Shown above`/`Oben angezeigt` row link, and closed scripted
incident text/log disclosures with the screenshot inline where present (the
fixture has the closed `.logBox` log; rows 1/2 have no incident text/log
attachment and keep their inline screenshot). Rows 3–5 are passed/attention-only
outputs with no `#incident` panel, no triage lead-reason omission and no
`Shown above` link (row 5 has no triage); they exercise only the shared CSS,
client and static-form changes. New
report HTML bytes (default/static/German/baseline): row 1
100,109/77,123/102,166/106,155 B; row 2 JSON 81,932/59,080/83,836/87,365 B;
row 2 NDJSON 82,208/59,356/84,134/87,641 B; row 3
292,444/270,463/296,959/298,639 B; row 4
287,546/265,932/290,375/301,086 B; row 5
104,665/82,662/106,717/110,611 B; fixture 95,683/72,954/97,824 B. Chromium
browser smoke (Playwright 1.66.1 / Chromium 161.0.8219.4; 54 page checks: six
variants x default/static/German x 1440x900, 390x844, 320x700 at 200 % text)
passed with no console/page errors, no external requests, overflow <=1 px;
German `lang` verified on every German output with incident heading/row link
and incident/collapse/triage/role checks where present (rows 1, 2 and the
fixture; rows 3–5 as no-incident attention-only/static pages), and screenshot
lightbox open/close/focus verified on row 1 story. Fixture log copy: `.logBox`
count 1, closed disclosure, visible copy
button with `hidden` cleared, Tab focus with 2 px solid outline, Enter copied
the full raw three-line log body (Windows path, Unix path and plain line),
label `Copied`, live
`Log copied to clipboard.`, summary click opened `pre.ansiLog` with full text.
Print/PDF: Chromium print lifecycle collapsed the panel first, print showed the
expanded detail, open log/`pre` and hid `.copyLog`/toggle, produced a 6-page
PDF (129,562 B), and `afterprint` restored the collapsed panel with the log
closed and copy control visible after re-expand; built CLI `--pdf
--pdf-header --pdf-page-numbers` produced 6-page A4 MediaBox 595.92x842.88 pt
(148,597 B; PDF bytes are not deterministic across runs) with report
95,704 B. Limitations: built CLI, not a packed tarball; host suites/Maven/
Docker/shim sidecar were not re-invoked; host inputs have no log attachment,
so log-copy/incident-log and print/PDF log checks used the recorded fixture;
Chromium browser smoke only on this Windows host (full Chromium/Firefox/WebKit
e2e matrix passed separately); PDF byte hash varies with Chromium metadata.
Evidence script/results in `%TEMP%\tolkira-incident-density-hosts\results.json`
(not committed).

## Report filter and print polish host-row check (2026-12-31, `report-filter-print-polish` #42)

**`report-filter-print-polish` host-row check (2026-12-31, issue #42; built
`dist/cli.js`, not a packed tarball).** Host: Windows 11 Pro `10.0.26300`
(`win32`/x64), Node `v26.15.1`, npm `12.2.3`, Playwright `1.66.1` / Chromium
`161.0.8219.4`. All five required 0.8.0 host input corpora were reused from
`%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5` (six
input variants: row 1 Seed-Test story JSON; row 2 `out.json` and `out.ndjson`;
row 3 Playwright JSON; row 4 Surefire directory; row 5 Cucumber-JVM JSON), plus
the deterministic `test/fixtures/messages/display-uri-s9.ndjson`,
`test/fixtures/messages/tags.ndjson` and
`test/fixtures/messages/all-statuses.ndjson` fixtures. Host suites, Maven,
Docker, shim sidecar and pack were not re-invoked. Evidence root
`%TEMP%\tolkira-report-filter-print-polish-hosts`; checker script
`%TEMP%\opencode\report-polish-host-finalize.mjs` and `results.json` are not
committed.

All five rows and the fixture passed (`failures: []`):

- **Unchanged machine outputs:** default/static/German/baseline summary JSON
  and baseline CI Markdown were byte-identical to the post-#43
  `tolkira-incident-density-hosts` references for all six variants and the
  fixture; default CLI emails under fixed clock `2026-11-20T09:30:00.000Z`,
  title `Host email` were byte-identical to the fixed-clock references for all
  six variants (4,929 / 4,963 / 4,963 / 4,699 / 4,697 / 4,476 B).
- **HTML deltas against post-#43 references:** default reports changed by
  +77..+83 B (row1 100,109->100,192 +83; row2 JSON 81,932->82,015 +83; row2
  NDJSON 82,208->82,291 +83; row3 292,444->292,527 +83; row4
  287,546->287,628 +82; row5 104,665->104,742 +77; fixture 95,683->95,766 +83),
  static reports by +79..+85 B (row1 77,123->77,208 +85; row2 JSON
  59,080->59,165 +85; row2 NDJSON 59,356->59,441 +85; row3
  270,463->270,548 +85; row4 265,932->266,016 +84; row5 82,662->82,741 +79;
  fixture 72,954->73,039 +85), German reports by +76..+82 B (row1
  102,166->102,246 +80; row2 JSON 83,836->83,916 +80; row2 NDJSON
  84,134->84,214 +80; row3 296,959->297,041 +82; row4 290,375->290,456 +81;
  row5 106,717->106,793 +76; fixture 97,824->97,904 +80), and baseline reports
  by +77..+83 B (row1 106,155->106,238 +83; row2 JSON 87,365->87,448 +83; row2
  NDJSON 87,641->87,724 +83; row3 298,639->298,722 +83; row4
  301,086->301,168 +82; row5 110,611->110,688 +77). After normalizing the
  expected shared `REPORT_CSS` (+73 B), scripted `CLIENT_SCRIPT` (-2 B), its
  unchanged-length CSP hash, report-size footer digits, `details.matrixHint`
  copy (+4 B), English singular `triage.lead` word (+1 B per occurrence, where
  1 of 2), `format.passedOfAttempted` singular form and count-pair NBSP bytes
  (2-6 B per report), all 27 host/fixture HTML files were byte-identical to their
  post-#43 references; no MiB row triggered on the host corpus (all reports <1 MiB) and
  no unexpected diff was found.
- **Report shell browser smoke:** 21 Chromium page checks (six host defaults at
  1440x900, 390x844 and 320x700 at 200 % text, plus fixture default/static/de at
  390x844): zero page/console errors, zero non-file/data requests, horizontal
  overflow <=1 px (measured 0), `data-total` and scenario-row counts matched the
  summary, current `REPORT_CSS`/client/CSP and report-size labels matched,
  count pills carried NBSP, static reports stayed script-free, scripted reports
  loaded the client; zero failures.
- **Tag filter title behavior:** `tags.ndjson` fixture at 390x844 and
  320x700 at 200 % text: initial `title` empty; selecting `@feature-tag` set
  value/title/`?tag=@feature-tag`; accessible label `Tag`; option values
  unchanged; direct `?tag=@feature-tag` restore set value/title; clearing reset
  both to empty; select stayed inside the viewport with 0 overflow.
- **Slowest row and PDF:** `all-statuses.ndjson` with `--slowest 3` rendered 3
  `triageItem slowestItem` rows and ordinary `triageItem` rows; Chromium
  computed `breakInside: auto` on screen for both, `avoid` for every slowest row
  in print and `auto` for the ordinary triage row; the built CLI PDF run
  (report 92,467 B) produced a valid 6-page A4 PDF (`595.91998x842.88` pt,
  152,241 B) with header/page numbers; report/PDF bytes are varied by Chromium
  metadata and not compared as a byte pin.
- **Report-CSS wrap-fix addendum (follow-up after CI run 52914482896):**
  `.matrixHint { overflow-wrap:anywhere; }` adds 23 B to shared `REPORT_CSS`
  (46,371 -> 46,394 B), so every report HTML above gains exactly 23 B (the
  footer report-size digits keep the same width); default deltas become
  +100..+106 B, static +102..+108 B, German +99..+105 B and baseline
  +100..+106 B, and each listed absolute size increases by 23 B. Summary JSON,
  baseline CI Markdown and fixed-clock email bytes stay unchanged. The host rows
  were not re-run for this follow-up; the deltas are derived from the original
  host measurement plus the 23 B shared-CSS delta.
- **Client-script copy-helper cleanup addendum (CodeQL #120):** removing the
  unused result initializer in `src/render/report-client.ts` shrinks
  `CLIENT_SCRIPT` by 3 B (17,490 -> 17,487 B), so every non-static report HTML
  above shrinks by exactly 3 B (default, German and baseline rows; static rows
  embed no script and stay byte-identical; footer report-size digits keep the
  same width). Summary JSON, baseline CI Markdown and fixed-clock email bytes
  stay unchanged. Host rows were not re-run for this cleanup; the deltas are
  derived from the recorded measurement plus the 3 B client-script delta.

## 0.10.0 candidate host matrix (2026-12-31, HEAD `cc34c3b`)

**`0.10.0` candidate host-matrix validation (2026-12-31, HEAD `cc34c3b`;
candidate `tolkira-0.10.0.tgz` 436,969 B, 106 entries, 0 `.map`, SHA-256
`7ccd7a786e20599afbbe897f9b9a25f8285d34122472d293b1a3f98720786996`, shasum
`efabbfbcb5e160840e6d004a34cac743e2e79eff`).** All five required host rows
(six variants: row 1 Seed-Test story + group-mode, row 2 legacy JSON +
Messages, row 3 Playwright JSON, row 4 Surefire directory, row 5 Cucumber-JVM
JSON) plus the Seed-Test CJS/ESM compat shim passed on the clean-installed
packed candidate (`npm install <tarball> --ignore-scripts`, 17 packages, no
repo link; `--version` `0.10.0`, `--help` starts `Usage: tolkira`).
Environment: Windows 11 Pro `10.0.26300` x64, Node `v26.15.1`, npm `12.2.3`,
Playwright `1.66.1` / Chromium `161.0.8219.4`. The earlier `5d5e23b` pack
(436,550 B, SHA-256 `1635c396...`) was validated with the same rows; the final
`cc34c3b` pack differs only in packed `DESIGN.md`, `GLOSSARY.md` and
`SECURITY.md` (103/106 entries byte-identical including every `dist/` file and
`package.json`), and the rows reproduced: 251 deterministic files byte-identical,
only the expected run-specific history reports/sidecars differing by run
ids/timestamps, matching PDF pages/MediaBoxes. Host suites, Maven and producer
Java/Docker hosts were not re-run (pinned native captures reused from
`%TEMP%\tolkira-0.8.0-host-row1`..`row5`, hash-verified; host is Java 25 / no
Maven); optional `playwright-core@1.66.1` was installed only after the
non-PDF matrix for PDF checks. Pinned published `0.9.2` reference tarball
(410,903 B, shasum `4546dd58...`) was installed in a second isolated sandbox
with identical resolved dependency versions (17 packages each; fresh installs
resolved the same newer patch transitives in both sandboxes). Every
default/static/German/baseline summary, CI Markdown, index and fixed-clock
default email (title `Host email`, clock `2026-11-20T09:30:00.000Z`) is
byte-identical to installed `tolkira@0.9.2` for all seven variants; manifests
differ only in `tool.version` (+1 B); HTML reports carry the intended 0.10.0
shell deltas.

| Row | Host pin | Input and counts | Candidate evidence and result |
| --- | --- | --- | --- |
| 1 — Seed-Test legacy JSON and compat shim | `adessoSE/Seed-Test` branch `AI-integration-prototype` at `ce2cad890bfda23f49cb9b2c47182f49df846f20` | story JSON 9,782 B: 1 feature / 3 scenarios (2 passed, 1 failed) / 12 steps / 1 attachment 5,234 B; group 2 JSONs 17,989 B: 2 / 4 (3 passed, 1 failed) / 16 steps / 2 attachments 10,468 B | **Pass.** Story default 100,212 B (`82B77FDE...`), group 118,911 B (`F580DA38...`); static 77,231 / 95,698 B; German 102,266 / 121,014 B; baseline 106,258 / 124,977 B; plain summaries 3,497 (`114398C0...`) / 4,446 B (`94AE7BD7...`), details 3,675 / 4,641 B, baseline 4,257 / 5,231 B; CI 512 / 513 B; index 637 / 638 B; fixed-clock email 4,935 / 4,934 B. Shim CJS and ESM byte-identical: story 100,795 B (`AE0BDAC2...`), group 119,380 B (`C8A0AEEB...`), sidecar 21,579 B (`F2DCD170...`), JSON-deep-equal to old reporter 21,580 B apart from one trailing LF; rerun with sidecar present keeps 2 / 4 counts and identical bytes. |
| 2 — Cucumber legacy JSON and Messages | official `@cucumber/cucumber@13.3.0`; `out.json` 3,302 B and `out.ndjson` 9,974 B | both: 1 feature / 2 scenarios (1 passed, 1 failed) / 5 steps / 2 attachments 140 B | **Pass.** Legacy default 82,035 B (`FCB331FF...`), Messages 82,311 B (`202B2DB1...`); static 59,188 / 59,464 B; German 83,936 / 84,234 B; baseline 87,468 / 87,744 B; plain summaries both 2,191 B (`D0DC05EA...`; details 2,350 / 2,582 B), baseline 2,504 B, CI 664 B, index 789 B, email 4,969 B (`FD83A37E...`) both. Legacy/Messages plain summaries, CI, index and email byte-identical. `--redact-paths` report tokens 2 -> 0 (report 81,861 / 82,137 B) and JSON/CI/index 1 -> 0; `--email-errors` snippet token 1 -> 0; `--email-meta` email 5,545 B (German 5,638 B) with escaped plain Metadata/Metadaten; `--details` misuse exits 2 without output, `--details --manifest` exits 0. |
| 3 — Playwright movies-app | `debs-obrien/playwright-movies-app` at `5d2cdf08e12a454132b6c86b3f72718d257ca460` | Playwright JSON 234,816 B: 3 features / 123 scenarios (121 passed, 2 skipped) / 236 steps / 4 attachments 161 B | **Pass.** Default 292,547 B (`78A0A3BA...`), static 270,571 B, German 297,061 B, baseline 298,742 B; plain summary 73,582 B (`FFCF5697...`; details 87,129 B), baseline 74,539 B, CI 483 B, index 608 B, email 4,705 B (`3F22CB4C...`); redaction unchanged (0 path tokens). |
| 4 — JUnit XML | `spring-projects/spring-petclinic` at `500158f732419217507c7656904b8e6aa1bcc0d6` | Surefire dir 18 `TEST-*.xml` / 938,743 B (36 files): 20 features / 79 scenarios (77 passed, 2 skipped) / 79 steps / 28 attachments 69,184 B | **Pass.** Default 287,648 B (`5EDB25C2...`), static 266,039 B, German 290,476 B, baseline 301,188 B; plain summary 44,080 B (`77559D16...`; details 44,195 B), baseline 61,322 B, CI 541 B, index 666 B, email 4,703 B (`08B63288...`); zero-test Postgres XML renders no feature/summary entry; `--redact-paths` report 28 -> 0 tokens (report 286,416 B `0DE5113D...`), JSON/CI/index stay 0; `--email-meta` email 5,279 / 5,375 B. |
| 5 — Cucumber JSON from Cucumber-JVM | `cucumber/cucumber-jvm-examples` at `f71480fba12239cc10c8d1a87fab69cfcf31686c` (`calculator-java-junit-jupiter`) | `cucumber.json` 14,774 B; baseline source 30,440 B: 3 features / 8 scenarios passed / 54 steps / 18 attachments 498 B | **Pass.** Default 104,762 B (`D7CD8603...`), static 82,764 B, German 106,813 B, baseline 110,708 B; plain summary 11,166 B (`808C41C0...`; details 11,432 B), baseline 11,934 B, baseline-source summary 11,167 B (`B57CD001...`), CI 342 B, index 467 B, email 4,482 B (`0C60455E...`). |

- **Offline/HTML/browser/PDF:** all 35 candidate HTML files (7 variants x
  default/static/German/baseline/email report) pass one `<main>`, matching CSP
  script hashes/directives (`script-src 'none'` and 0 scripts static), no
  external resource URLs/CSS imports, inline screenshots for rows 1-2 and no
  temp-path leak. 42 Chromium checks (21 default at 1440x900, 390x844 and
  320x700@200% text; 7 static; 7 baseline; German row 1; 2 shim; 3 print;
  slowest print) pass with 0 page/console errors, 0 non-file/data requests,
  0 horizontal overflow; search no-match 0/match >=1/restore total; baseline
  options all/new-failure/fixed/changed (row 1 new-failure 1 row, rows 2-5 0;
  reset restores totals); static 0 scripts/all details open; print hides
  topbar/toolbar; slowest rows break-inside avoid in print, auto on screen and
  for ordinary triage rows. 16 full-page screenshots (1440x900 and 390x844,
  plus shim 390) stayed in the temp root. All 7 A4 PDFs (with `--pdf-header
  --pdf-page-numbers`) exit 0 with valid `%PDF-` files: pages row 1 story 5 /
  group 6, row 2 legacy+Messages 4+4, row 3 45, row 4 63, row 5 10; MediaBox
  `595.91998x842.88` pt; images 2/2/1/1/0/0/0; row 2 Letter 4 pages `612x792`
  pt. `--fail-on failed` exits 3 on rows 1-2 and 0 on rows 3-5 with manifest
  `gate.triggered` true/false; `--history` 2 runs; `--slowest 3` adds 2-3 rows
  without changing `--json`; `--email-meta` row 1/2/4 en/de escaped block
  under 100 KB with report and `--json` unchanged; `--redact-paths` keeps
  summary shape unchanged and removes all path tokens.
- **Container smoke:** `node scripts/container-smoke.mjs --tarball <candidate>`
  passed on the final candidate tarball with Docker Desktop `29.10.2` Linux
  engine: both pinned images
  `node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400`
  and `node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e`
  (Node v22.24.0, npm 10.9.9) exit 0 for legacy-minimal, Messages
  all-statuses and JUnit basic and 3 for Messages `--fail-on failed`; non-PDF,
  no browser engine, verification containers `--network none`.
- **Limitations:** host suites, Maven and producer Docker hosts were not
  re-run (pinned native captures reused; Maven absent, host Java 25 only);
  browser/PDF checks are Chromium-only on Windows; row 3 input has no retried
  attempts; fresh installs resolved identical newer patch transitives in both
  sandboxes (`markdown-it` 15.3.0, `linkify-it` 6.1.3, `argparse` 0.3.5;
  lockfile pins 15.2.1/6.1.2/3.0.4); the approved producer-payload exception
  remains for default row 2/row 4 producer text (2 report / 1 each JSON, CI,
  index and 28 report path tokens; opt-in `--redact-paths` removes all);
  manifests differ only in `tool.version` and history/PDF bytes move with run
  ids/timestamps/Chromium metadata. Full per-row details, full hashes and
  commands: [`release-host-evidence.md`](../openspec/changes/archive/2026-12-31-report-filter-print-polish/release-host-evidence.md).

## PDF paper size host-row check (2027-01-01, `pdf-paper-size` B-030)

**`pdf-paper-size` (opt-in custom PDF paper `--pdf-paper`/`PdfOptions.paper`,
B-030) host-row check (2027-01-01, HEAD `3e8de19`; built `dist/cli.js`, not a
packed tarball).** All five required rows (six input variants: row 1 story JSON,
row 2 `out.json` and `out.ndjson`, row 3 Playwright JSON, row 4 Surefire
directory, row 5 Cucumber-JSON) were checked on the built `dist/cli.js` with the
pinned 0.8.0 host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker were not
re-invoked; evidence root `%TEMP%\tolkira-0110-pdf-paper-hosts`, outputs,
scripts and `results.json` not committed; no packed tarball, full packed matrix
at release prep). Host: Windows 11 Pro `10.0.26300` x64, Node `v26.15.1`, npm
`12.2.3`, Playwright `1.66.1` / Chromium `161.0.8219.4`, OpenSpec `2.5.0`.
Inputs matched the pinned bytes/SHA-256 (`6bf46802…` row 1 9,782 B;
`6a76cacc…`/`765ba504…` row 2 3,302/9,974 B; `03ecec3b…` row 3 234,816 B; row 4
18 `TEST-*.xml`/938,743 B; `186394cc…` row 5 14,774 B). All six variants passed
(`PDF PAPER ROW 1 OK` through `PDF PAPER ROW 5 OK`): default `--pdf` and
explicit `--pdf-format a4` produced A4 MediaBox 595.91998x842.88 pt, and
`--pdf-format letter` produced 612x792 pt, with 12 mm insets (±2 pt) and page
counts/images matching the pinned S17/S18 rows on every variant (row 1 5 pages /
2 images A4 and 5/2 Letter; row 2 JSON and NDJSON 4/1 A4 and 4/1 Letter; row 3
45/0 A4 vs 48/0 Letter; row 4 63/0 vs 66/0; row 5 10/0 both). `--pdf-paper
100x150` produced MediaBox 283.91998x426 pt (nominal 283.46x425.20, ±2 pt) and
`--pdf-paper 100.5x150.25` produced 285.12x426 pt (nominal 284.88x425.91), both
with 12 mm insets, the same image counts as default, archive text and no
`about:blank`/URL/temp-path/browser footer; report HTML bytes were identical with
and without `--pdf-paper`. `--pdf-header --pdf-page-numbers --pdf-paper 100x150
--title "Host <PDF>"` kept the custom MediaBox, insets and screenshots, rendered
the escaped `Host <PDF>` header and `N/M` footer on every page (six variants: 12,
10, 10, 141, 233, 24 pages) with no browser footer or path leak. CLI/API parity:
built `dist/index.js` `renderPdf(html, { paper: { widthMm: 100, heightMm: 150 }
})` on the same report HTML matched CLI 100x150 page count, MediaBox, images and
insets on all six variants (same byte lengths; SHA-256 differed only in Chromium
metadata/IDs, not byte-identical). No temp files or committed artifacts
remained. Limitations: built CLI, not a packed tarball; host suites, Maven and
Docker were not re-run; host inputs are English; narrow custom paper paginates
heavily (row 3 141 vs 45 A4 pages, row 4 233 vs 63), a documented print/delivery
limit rather than mobile readability; Chromium only on Windows; row 4 directory
has 36 files / 945,561 B total (the 18 XML input bytes match; the 0.9.1 table's
946,919 B aggregate is a different `host-petclinic-0.5.1` corpus). Evidence
details including the CMP parity comparison:
`openspec/changes/archive/2027-01-02-pdf-paper-size/host-evidence.md`.

## PDF footer text host-row check (2027-01-01, `pdf-footer-text` B-022, pre-inset HEAD 435d90c; superseded by the 3d1ee38 re-check below)

**`pdf-footer-text` (opt-in literal PDF footer `--pdf-footer`/`PdfOptions.footer`,
B-022, issue #49) host-row check (2027-01-01, HEAD `435d90c`; built
`dist/cli.js` 515,108 B, SHA-256
`c7549655c9d874ce7e48fdd5cd2c304d024ff4a0840caccc483a2a400f792432`; built
`dist/index.js` 440,388 B, SHA-256
`fc92ee2d926d843345e6c024f0daf2052159f48d9204d1487816867bb6e04328`; not a
packed tarball).** All five required rows (six input variants: row 1 story JSON,
row 2 `out.json` and `out.ndjson`, row 3 Playwright JSON, row 4 Surefire
directory, row 5 Cucumber-JSON) were checked on the built `dist/cli.js` with the
pinned 0.8.0 host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker were not
re-invoked; evidence root `%TEMP%\tolkira-0110-pdf-footer-hosts`, outputs,
scripts and `results.json` not committed and the temporary root removed after
recording; full packed matrix at release prep). Host: Windows 11 Pro
`10.0.26300` x64, Node `v26.15.1`, npm `12.2.3`, Playwright/`playwright-core`
`1.66.1`, Chromium `161.0.8219.4`, OpenSpec `2.5.0`. Inputs matched the pinned
bytes/SHA-256 (`6bf46802…` row 1 9,782 B; `6a76cacc…`/`765ba504…` row 2
3,302/9,974 B; `03ecec3b…` row 3 234,816 B; row 4 18 `TEST-*.xml`/938,743 B
(36 files/945,561 B); `186394cc…` row 5 14,774 B). Every variant ran, with
`--title "Host <PDF>"` and footer `"Confidential Host <PDF>"`: report/`--json`
baseline; default `--out … --pdf … --json`; `--pdf-footer` alone; composed
`--pdf-footer --pdf-header --pdf-page-numbers` on A4 and Letter
(`--pdf-format letter`); `--locale de` default and composed A4; landed narrow
`--pdf-paper 30x150` composed; and custom `--pdf-paper 100x150` composed. All
six variants passed (`PDF FOOTER <slug> OK` for every variant): A4
MediaBox **595.91998×842.88 pt**, Letter **612×792 pt**, `100x150`
**283.91998×426 pt** (nominal 283.46×425.20), `30x150` **85.919998×426 pt**
(nominal 85.04×425.20); 12 mm insets measured left/bottom 33.75 pt and
right/top 34.18–34.29 pt (all within ±2 pt of 34.0157 pt) on every PDF; footer
text once, escaped header `Host <PDF>` and unbroken `N/M` page numbers on every
page (exact per-page text delta against the default A4/German PDF proved only
header/footer/page number added, no double-escaped entities); screenshots
preserved (row 1 2 images, row 2 both 1, rows 3–5 0) on every A4, Letter,
German and `100x150` run; no `about:blank`, `chrome://`, URL, `file://`, added
date, local/evidence/output path or browser `Page N of M`; no `.tmp` or
unexpected leftover files (row 1 20 files including six inspection PDFs, the 14
main files; all other variants 14 files). Default report HTML bytes/hashes
matched the landed `pdf-paper-size` host-row baseline and are identical with
and without footer/paper flags: row 1 100,218 B (`5c646464…`), row 2 JSON
82,041 B (`c0aec989…`), row 2 NDJSON 82,317 B (`0f6229f3…`), row 3 292,553 B
(`c24e818c…`), row 4 287,654 B (`100bc0b6…`), row 5 104,768 B (`9dd4494e…`);
`--json` summaries matched the pinned candidate/paper baseline and are identical
across runs: 3,497 B (`114398c0…`), 2,191 B (`d0dc05ea…`) for both row 2
inputs, 73,582 B (`ffcf5697…`), 44,080 B (`77559d16…`), 11,166 B
(`808c41c0…`).

| Row | Host pin | Input | Result and PDF pages / images (A4 · Letter · German · 100x150 · 30x150) |
| --- | --- | --- | --- |
| 1 — Seed-Test legacy JSON | `adessoSE/Seed-Test` branch `AI-integration-prototype` at `ce2cad890bfda23f49cb9b2c47182f49df846f20` | story JSON 9,782 B | **Pass.** MediaBoxes/insets/footer/page numbers/leaks/no leftovers all clear; 5·2 · 5·2 · 5·2 · 12·2 · 50·0 (pre-existing narrow clipping). |
| 2 — Cucumber legacy JSON and Messages | official `@cucumber/cucumber@13.3.0`; `out.json` 3,302 B and `out.ndjson` 9,974 B | legacy JSON and Messages | **Pass.** JSON 4·1 · 4·1 · 4·1 · 10·1 · 40·1; NDJSON 4·1 · 4·1 · 4·1 · 10·1 · 43·1. |
| 3 — Playwright movies-app | `debs-obrien/playwright-movies-app` at `5d2cdf08e12a454132b6c86b3f72718d257ca460` | `playwright.json` 234,816 B | **Pass.** 45·0 · 48·0 · 45·0 · 141·0 · 330·0. |
| 4 — JUnit XML | `spring-projects/spring-petclinic` at `500158f732419217507c7656904b8e6aa1bcc0d6` | 18 Surefire XMLs / 938,743 B | **Pass.** 63·0 · 66·0 · 63·0 · 233·0 · 1,685·0. |
| 5 — Cucumber JSON from Cucumber-JVM | `cucumber/cucumber-jvm-examples` at `f71480fba12239cc10c8d1a87fab69cfcf31686c` (`calculator-java-junit-jupiter` module) | `cucumber.json` 14,774 B | **Pass.** 10·0 · 10·0 · 10·0 · 24·0 · 99·0. |

Long/wide footer inspection on row 1 (188-code-point realistic build banner
`Confidential nightly build for the checkout acceptance suite - branch
feature/pdf-footer-text - environment staging - do not distribute externally -
generated for PDF delivery verification`, and 113-code-point mixed CJK/wide
banner `机密 – 内部使用 – 构建 2027-01-01 – 分支 feature/pdf-footer-text – 环境
staging – Vertraulich – Überprüfung – 请勿外传 – PDF 交付验证`, both under the
200-code-point cap and rendered without ellipsis) on A4, Letter and `30x150`
with `--pdf-page-numbers`: the complete escaped footer was extracted exactly
once and `N/M` on every page (A4/Letter 5/5 pages, 2 images; `30x150` 50/50
pages, 0 images from pre-existing narrow clipping), with no leaks/added chrome.
This is a text-layer inspection only, not an overlap-free or full-visibility
claim: footer templates render at the paper width, so long/wide footer text may
wrap and extend upward into page content or clip, and `30x150` narrow paper is
the documented accepted limit. These host rows ran on the pre-inset template at
`435d90c`; the combined-row 12 mm inset fix is covered by the Chromium e2e and
`evidence.md`.
Narrow `30x150` also clipped report content/screenshots on row 1 (0 images,
missing `Locked account`; a paper-only `30x150` run without any footer
reproduced the same 50 pages/0 images/missing marker), row 2 NDJSON (missing
`Failing scenario with a screenshot`), row 3 (missing `Manage List Pages Require
Authentication`) and row 5 (missing `Addition`); that is the pre-existing landed
`pdf-paper-size` narrow-paper limit, not footer behavior, and all markers and
screenshots are preserved on A4, Letter, German and `100x150`. CMP parity:
official `@cucumber/html-formatter@24.4.0`, `multiple-cucumber-html-reporter@4.6.0`
and `allure@3.22.1` checked from local pinned installs have no built-in PDF
export, no PDF/print footer option and no print stylesheet; MCHR `pageFooter` is
an HTML report-page option only (HTML/Tailwind), not a PDF footer — see
`docs/COMPATIBILITY.md` (rendered output/README/CSS/command
scan: no `@page`, `@media print`, `window.print`, `headerTemplate`,
`footerTemplate` or `pdf` command); local `playwright-core@1.66.1`
`page.pdf` has `displayHeaderFooter`/`headerTemplate`/`footerTemplate` with
Chromium classes `date`, `title`, `url`, `pageNumber`, `totalPages` (scripts not
evaluated, page styles not visible). Tolkira intentionally emits only fixed
`pageNumber`/`totalPages` spans and sanitized/escaped literal footer text, never
`url`/`date`/`title` classes or arbitrary templates; no parity gap, no
overclaim and no new follow-up issue/backlog item (existing product boundaries
cover the differences). Limitations: built CLI not packed tarball; host
suites/Maven/Docker not re-run and pinned native 0.8.0 inputs reused
(hash-verified); Chromium-only on Windows; host inputs English plus German
locale variant; Chromium PDF SHA-256 not byte-deterministic (shape/text
compared); narrow `30x150` pagination is heavy (row 4 1,685 pages) and clips
content (documented limit); evidence root temporary and removed. Full per-row
details, commands, hashes and CMP table in
`openspec/changes/archive/2027-01-02-pdf-footer-text/evidence.md` (task 5.2).

## PDF footer text host-row re-check (2027-01-01, HEAD `3d1ee38`, inset build)

**`pdf-footer-text` (opt-in literal PDF footer `--pdf-footer`/`PdfOptions.footer`,
B-022, issue #49) current-build host-row re-check (2027-01-01, HEAD
`3d1ee38c57d533a9e810e697627004346ac1654e`; built `dist/cli.js` 515,145 B,
SHA-256
`da793351c9b1a5aaa7713185159fdbedc58e5350f25cf390175f4dc69db2c09d`, ceiling
525,447 B; built `dist/index.js` 440,425 B, SHA-256
`57cd06016745fb49be4c8a57f2283ec7a1b73d8f45c35b1cf0f1ad0d481814cd`, ceiling
449,233 B; not a packed tarball).** This supersedes the pre-inset `435d90c`
record above (kept historical, commit `a91dd95`); the fixer commits `6ac43fa` +
`3d1ee38` inset the combined footer+pageNumbers flex row with
`width:100%;box-sizing:border-box;padding:0 12mm`. All five required rows (six
input variants: row 1 story JSON, row 2 `out.json` and `out.ndjson`, row 3
Playwright JSON, row 4 Surefire directory, row 5 Cucumber-JSON) were re-run on
the freshly built `dist/cli.js` with the same pinned 0.8.0 host inputs reused
from `%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5`
(host suites, Maven and Docker not re-invoked; inputs hash-verified; evidence
root `%TEMP%\tolkira-0110-pdf-footer-insets-hosts` temporary; outputs, scripts
and `results.json` not committed and the temporary root removed after
recording). Host: Windows 11 Pro `10.0.26300` x64, Node `v26.15.1`, npm
`12.2.3`, Playwright/`playwright-core` `1.66.1`, Chromium `161.0.8219.4`,
OpenSpec `2.5.0`. Every variant ran, with `--title "Host <PDF>"` and footer
`"Confidential Host <PDF>"`: report/`--json` baseline; default `--pdf`;
`--pdf-footer` alone; composed `--pdf-footer --pdf-header --pdf-page-numbers`
on A4 and Letter (`--pdf-format letter`); `--locale de` default and composed
A4; landed narrow `--pdf-paper 30x150` composed; and custom `--pdf-paper
100x150` composed; row 1 also ran the 188-code-point `<LONG>` and 113-code-point
`<WIDE>` inspection banners on A4, Letter and `30x150` with
`--pdf-page-numbers`. All six variants passed (`PDF FOOTER INSET <slug> OK` for
every variant): MediaBoxes A4 **595.91998×842.88 pt**, Letter **612×792 pt**,
`100x150` **283.91998×426 pt**, `30x150` **85.919998×426 pt**; report-content
12 mm insets left/bottom 33.75 pt, right/top 34.18–34.29 pt (within ±2 pt of
34.0157 pt) on every PDF. **Combined-row geometry (current inset build, measured
per page):** on A4, Letter, German and `100x150` the footer text starts
**11.997 mm** from the left edge and unbroken page numbers end
**11.969–11.999 mm** from the right edge on every page (A4/German
11.969–11.970, Letter 11.998–11.999, `100x150` 11.970–11.971; within ~0.03 mm
of the 12 mm margins; matches the fixer-round A4 `pdftotext -bbox` 34.0078 pt
text xMin / 561.993 pt page-number xMax). On `30x150` footer text starts
**11.997 mm** from the left edge on every page across all 2,247 pages and
header/footer/page-number text geometry matches, but the 6 mm content box
cannot hold the 8 px gap plus an unbroken page-number span: page numbers end
**9.721–10.899 mm** from the right edge on rows 1, 2 and 5, **7.365–9.722 mm**
on row 3 and **5.014–8.545 mm** on row 4 — **1.10–6.99 mm overflow past the
12 mm right inset**, still at least 5.01 mm inside the paper edge; this is the
documented accepted narrow-paper overflow limit (page numbers clip/overflow
rather than wrap; footer text wraps upward), not an overlap-free claim. Footer
text once, literal escaped header `Host <PDF>` and `N/M` on every page; exact
per-page text delta against default A4/German proved only header/footer/page
number added; no `about:blank`, `chrome://`, URL, `file://`, added date,
local/evidence/output path or browser `Page N of M`; no `.tmp`/leftover files
(row 1 20 files incl six inspection PDFs, others 14 files). Default report
HTML bytes/hashes and `--json` summaries are unchanged from the pre-inset run
and pinned baselines: row 1 100,218 B (`5c646464…`) / 3,497 B (`114398c0…`),
row 2 both 82,041/82,317 B (`c0aec989…`/`0f6229f3…`) / 2,191 B (`d0dc05ea…`),
row 3 292,553 B (`c24e818c…`) / 73,582 B (`ffcf5697…`), row 4 287,654 B
(`100bc0b6…`) / 44,080 B (`77559d16…`), row 5 104,768 B (`9dd4494e…`) /
11,166 B (`808c41c0…`); reports and summaries are identical across all
`--json`/output runs. Screenshots preserved on A4/Letter/German/`100x150` (row
1 2, row 2 both 1, rows 3–5 0). Narrow `30x150` keeps short-footer
header/footer/`N/M` text on every page but retains the pre-existing report
clipping (row 1 0 images + missing `Locked account`; row 2 NDJSON, row 3 and
row 5 missing the same markers as before; row 4 all markers). Long/wide
inspection: A4/Letter extract complete footer once + `N/M` on every page (5/5,
2 images; geometry L 11.997 / R 11.969–11.998 mm); on `30x150` the inset 6 mm
content box wraps long/wide text upward off the page, leaving only the trailing
61/60 characters on every page and clipping the page-number spans off
(`pageNumberPages 0/50`), the documented narrow wrapping/clipping accepted
limit (the pre-inset full narrow extraction above is historical). CMP parity
findings are unchanged from the pre-inset record (official 24.4.0, MCHR 4.6.0
and Allure 3.22.1 have no built-in PDF export, no PDF/print footer option and no
print stylesheet; MCHR `pageFooter` is an HTML report-page option only
(HTML/Tailwind), not a PDF footer — see `docs/COMPATIBILITY.md`; Playwright
1.66.1 exposes `date`/`title`/`url`/`pageNumber`/`totalPages` templates that Tolkira
intentionally narrows to fixed safe spans and literal escaped footer text); no
new parity gap or follow-up.

| Row | Host pin | Input | Result and PDF pages / images (A4 · Letter · German · 100x150 · 30x150) |
| --- | --- | --- | --- |
| 1 — Seed-Test legacy JSON | `adessoSE/Seed-Test` branch `AI-integration-prototype` at `ce2cad890bfda23f49cb9b2c47182f49df846f20` | story JSON 9,782 B | **Pass.** 5·2 · 5·2 · 5·2 · 12·2 · 50·0; combined A4 L/R 11.997/11.969 mm, 30x150 L/R 11.997/9.721–10.899 mm. |
| 2 — Cucumber legacy JSON and Messages | official `@cucumber/cucumber@13.3.0`; `out.json` 3,302 B and `out.ndjson` 9,974 B | legacy JSON and Messages | **Pass.** JSON 4·1 · 4·1 · 4·1 · 10·1 · 40·1; NDJSON 4·1 · 4·1 · 4·1 · 10·1 · 43·1; combined A4 L/R 11.997/11.969 mm, 30x150 L/R 11.997/9.721–10.899 mm. |
| 3 — Playwright movies-app | `debs-obrien/playwright-movies-app` at `5d2cdf08e12a454132b6c86b3f72718d257ca460` | `playwright.json` 234,816 B | **Pass.** 45·0 · 48·0 · 45·0 · 141·0 · 330·0; combined A4 L/R 11.997/11.970 mm, 30x150 L/R 11.997/7.365–9.722 mm. |
| 4 — JUnit XML | `spring-projects/spring-petclinic` at `500158f732419217507c7656904b8e6aa1bcc0d6` | 18 Surefire XMLs / 938,743 B | **Pass.** 63·0 · 66·0 · 63·0 · 233·0 · 1,685·0; combined A4 L/R 11.997/11.970 mm, 30x150 L/R 11.997/5.014–8.545 mm. |
| 5 — Cucumber JSON from Cucumber-JVM | `cucumber/cucumber-jvm-examples` at `f71480fba12239cc10c8d1a87fab69cfcf31686c` (`calculator-java-junit-jupiter` module) | `cucumber.json` 14,774 B | **Pass.** 10·0 · 10·0 · 10·0 · 24·0 · 99·0; combined A4 L/R 11.997/11.970 mm, 30x150 L/R 11.997/9.721–10.899 mm. |

Limitations: built CLI not packed tarball; host suites/Maven/Docker not re-run
and pinned native 0.8.0 inputs reused (hash-verified); Chromium-only on
Windows; host inputs English plus German locale; Chromium PDF SHA-256 not
byte-deterministic (shape/text/geometry compared); long/wide footer text may
wrap upward/clip and narrow `30x150` footer text/page numbers clip or overflow
(documented accepted limits, not overlap-free/pixel claims); temporary evidence
root removed. Full per-row details, commands, hashes and geometry measurements
in `openspec/changes/archive/2027-01-02-pdf-footer-text/evidence.md` (task 5.2 re-check).

## PDF size warning host-row check (2027-01-01, `pdf-size-warning` B-028, issue #50)

**`pdf-size-warning` (advisory PDF size warning sharing `--max-size`,
B-028, issue #50) host-row check (2027-01-01, HEAD
`259f61a4c9dbbb724269318e5e012933fe76cd7e`; built `dist/cli.js` 515,562 B,
SHA-256 `a7e591caad56dd7101a65065621c21fcd0b274dcd10bf6edbe6126c307b460d6`,
ceiling 525,873 B; built `dist/index.js` 440,425 B, SHA-256
`57cd06016745fb49be4c8a57f2283ec7a1b73d8f45c35b1cf0f1ad0d481814cd`; built
compat `dist/compat/cucumber-html-reporter.js` 18,761 B, SHA-256
`8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` unchanged;
not a packed tarball).** All five required rows (six input variants: row 1
Seed-Test story JSON + compat shim story/group, row 2 `out.json` and
`out.ndjson`, row 3 Playwright JSON, row 4 Surefire directory, row 5
Cucumber-JSON) were checked on the built `dist/cli.js` with the pinned 0.8.0
host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker not re-invoked
because the pinned producer artifacts are unchanged and were hash-verified;
evidence root `%TEMP%\tolkira-0110-pdf-size-hosts` temporary, outputs, scripts
and `results.json` not committed and the temporary root removed after
recording; no host repo modified). Host: Windows 11 Pro `10.0.26300` x64,
Node `v26.15.1`, npm `12.2.3`, Playwright/`playwright-core` `1.66.1`, Chromium
`161.0.8219.4`, OpenSpec `2.5.0`. Every variant ran with `--title "Host <PDF>"`
and `--json`: baseline report/JSON; default `--pdf` (default A4 print options);
forced warning with `--max-size 0.001`; raised threshold `--max-size 1`;
German default and forced-warning runs (`--locale de`); no-`--pdf` run with
`--max-size 0.001`; and a PDF-only threshold between HTML and PDF sizes
(`--max-size 0.1` on rows 1, 2 JSON/NDJSON and 5; `--max-size 0.3` on row 4;
row 3 skipped because HTML 292,553 B > PDF 286,131 B makes a PDF-only warning
impossible). All six variants and the compat shim passed (`results.json`: 682
checks, 0 failures; every CLI run exit 0; no `.tmp`/leftover files: 14 files
per variant, 12 on row 3).

Default host PDFs stayed valid (`%PDF-`/`%%EOF`), A4 MediaBox
**595.91998x842.88 pt**, content insets left/bottom 33.75 pt, right 34.1817 pt,
top 34.1456 pt (12 mm nominal 34.0157 pt, within ±2 pt), with page counts,
image counts and byte lengths equal to the implementation-start baseline
(landed sibling `pdf-footer-text` re-check at `3d1ee38`, same tree as
`615bf8a`; Chromium SHA-256 is not byte-deterministic and was not asserted
equal across runs). Default PDF byte lengths: row 1 **124,538 B** (5 pages /
2 images), row 2 JSON **117,264 B** (4/1), row 2 NDJSON **118,027 B** (4/1),
row 3 **286,131 B** (45/0), row 4 **363,256 B** (63/0), row 5 **148,942 B**
(10/0); German default PDFs 130,934 / 122,025 / 123,367 / 289,523 / 365,320 /
152,117 B. Default report HTML and `--json` summaries were byte-identical to
the recorded implementation-start baseline (report sizes/hashes: row 1 100,218
B `5c646464819f…`, row 2 JSON 82,041 B `c0aec98983be…`, row 2 NDJSON 82,317 B
`0f6229f34244…`, row 3 292,553 B `c24e818c100b…`, row 4 287,654 B
`100bc0b629e8…`, row 5 104,768 B `9dd4494e83c6…`; summaries 3,497 B
`114398c08b7d…`, 2,191 B `d0dc05eab649…` for both row 2 inputs, 73,582 B
`ffcf5697e8b6…`, 44,080 B `77559d167e15…`, 11,166 B `808c41c04c08…`) and
identical across each variant's baseline, default PDF, warning, raised,
German and no-PDF runs. Forced `--max-size 0.001` emitted exactly two stderr
lines in order — the report HTML warning first, then the exact PDF size warning
`tolkira: warning: PDF is <size> MB, above the 0.001 MB threshold; large
screenshots or attachments inflate the PDF and can exceed CI artifact, mail or
memory limits. Reduce scope or attachments, or use browser print for a
filtered view.` — with exit 0, machine stdout unchanged, report bytes/SHA
unchanged and PDF shape/page count/MediaBox/insets/text/byte length identical
to the default run (SHA differs across Chromium launches). `--max-size 1` was
silent on all variants; no `--pdf` emitted only the report HTML warning and no
PDF warning; German forced warnings stayed the same plain English copy while
German report/PDF bytes stayed identical to the German default run.
Capabilities stayed 1,464 B `fa405b04…` and still reject `--capabilities
--max-size 5` with exit 2; `--version` 0.10.0. Row 1 compat shim (built compat
entry, Seed-Test exact options): story 100,795 B `ae0bdac2…`, group 119,380 B
`c8a0aeeb…`, sidecar 21,579 B `f2dcd170…`, unchanged on rerun with sidecar
present and deep-equal to the old reporter sidecar apart from the trailing LF;
zero stdout/stderr bytes and no PDF warning.

| Row | Host pin | Input | Result and measured values |
| --- | --- | --- | --- |
| 1 — Seed-Test legacy JSON and compat shim | `adessoSE/Seed-Test` branch `AI-integration-prototype` at `ce2cad890bfda23f49cb9b2c47182f49df846f20` | story JSON 9,782 B; group 2 JSONs 17,989 B | **Pass.** Report 100,218 B, summary 3,497 B (1/3 scenarios, 2 passed 1 failed); default PDF 124,538 B 5p/2i; warning lines HTML `0.1 MB` then PDF `0.1 MB`; `--max-size 0.1` -> PDF-only `0.1 MB` above `0.1 MB`; German PDF 130,934 B; compat shim story 100,795 B / group 119,380 B / sidecar 21,579 B. |
| 2 — Cucumber legacy JSON and Messages | official `@cucumber/cucumber@13.3.0`; `out.json` 3,302 B and `out.ndjson` 9,974 B | legacy JSON and Messages | **Pass.** JSON report 82,041 B, NDJSON 82,317 B, both summaries 2,191 B (1/2 scenarios, 1 passed 1 failed); default PDFs 117,264 B and 118,027 B, both 4p/1i; warnings HTML `0.1 MB` then PDF `0.1 MB`; `--max-size 0.1` -> PDF-only `0.1 MB` above `0.1 MB`; German PDFs 122,025 B / 123,367 B. |
| 3 — Playwright movies-app | `debs-obrien/playwright-movies-app` at `5d2cdf08e12a454132b6c86b3f72718d257ca460` | `playwright.json` 234,816 B | **Pass.** Report 292,553 B, summary 73,582 B (3/123 scenarios, 121 passed 2 skipped); default PDF 286,131 B 45p/0i; warning lines HTML `0.3 MB (input 0.2 MB, attachments 0.0 MB decoded)` then PDF `0.3 MB`; German PDF 289,523 B; PDF-only threshold skipped (HTML > PDF). |
| 4 — JUnit XML | `spring-projects/spring-petclinic` at `500158f732419217507c7656904b8e6aa1bcc0d6` | 18 Surefire XMLs / 938,743 B | **Pass.** Report 287,654 B, summary 44,080 B (20/79 scenarios, 77 passed 2 skipped); default PDF 363,256 B 63p/0i; warning lines HTML `0.3 MB (input 0.9 MB, attachments 0.1 MB decoded)` then PDF `0.3 MB`; `--max-size 0.3` -> PDF-only `0.3 MB` above `0.3 MB`; German PDF 365,320 B. |
| 5 — Cucumber JSON from Cucumber-JVM | `cucumber/cucumber-jvm-examples` at `f71480fba12239cc10c8d1a87fab69cfcf31686c` (`calculator-java-junit-jupiter` module) | `cucumber.json` 14,774 B | **Pass.** Report 104,768 B, summary 11,166 B (3/8 scenarios, all passed); default PDF 148,942 B 10p/0i; warning lines HTML `0.1 MB` then PDF `0.1 MB`; `--max-size 0.1` -> PDF-only `0.1 MB` above `0.1 MB`; German PDF 152,117 B. |

CMP parity: official `@cucumber/html-formatter@24.4.0` (no bin/CLI, no PDF
export, print CSS or size threshold), `multiple-cucumber-html-reporter@4.6.0`
(no PDF/print/size warning; `pageFooter` HTML-only), `allure@3.22.1` (no PDF
export/print CSS; the agent human-report threshold is result count, not file
size) and Playwright `1.66.1` (`playwright pdf` has no `--max-size` or size
warning; `page.pdf` has no size threshold) show no parity gap: Tolkira's
advisory stderr warning sharing `--max-size`, unchanged PDF bytes/stdout/exit
and silent API are additive, documented and narrower by design; no new
follow-up issue/backlog item needed. Limitations: built CLI not packed tarball;
host suites/Maven/Docker not re-run and pinned native 0.8.0 inputs reused
(hash-verified); Chromium-only on Windows; host inputs English plus German
locale; Chromium PDF SHA-256 not byte-deterministic (shape/page count/
MediaBox/byte length compared); row 3 cannot produce a PDF-only threshold
warning (HTML > PDF); temporary evidence root removed. Full per-row details,
commands, hashes and CMP findings in `openspec/changes/archive/2027-01-02-pdf-size-warning/
evidence.md` (task 5.2).

## PDF OS sandbox host-row check (2027-01-01, `pdf-os-sandbox` B-029, issue #51)

**`pdf-os-sandbox` (opt-in Chromium OS sandbox `--pdf-sandbox`/`PdfOptions.chromiumSandbox`,
B-029, issue #51) host-row check (2027-01-01, HEAD `daff065`; production code
`596df0e` + docs/parity `dcb8b11`, `daff065` test-only lint fix; built
`dist/cli.js` 516,719 B, SHA-256
`c37980d5abb0f231b76c187bd9e97c3baa247e849ff4fa8da2bf500fc1e8d7bc`, ceiling
527,053 B; built `dist/index.js` 441,094 B, SHA-256
`f218bdf605cdb17a2df0b98b4a22ceb738ce40aef59b8b3105ea30814f009bde`; built
compat `dist/compat/cucumber-html-reporter.js` 18,761 B, SHA-256
`8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` unchanged;
not a packed tarball).** All five required rows (six input variants: row 1
Seed-Test story JSON, row 2 `out.json` and `out.ndjson`, row 3 Playwright JSON,
row 4 Surefire directory, row 5 Cucumber-JSON) were checked on the built
`dist/cli.js` with the pinned 0.8.0 host inputs reused read-only from
`%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5` (host
suites, Maven and Docker were not re-invoked because the pinned producer
artifacts are unchanged and were hash/byte-verified; evidence root
`%TEMP%\tolkira-0110-pdf-os-sandbox-hosts` temporary, outputs, scripts and
`results.json` not committed and the temporary root removed after recording; no
host repo modified). Host: Windows 11 Pro `10.0.26300` x64 (`win32`), Node
`v26.15.1`, npm `12.2.3`, Playwright/`playwright-core` `1.66.1`, Chromium
headless shell `161.0.8219.4` (`chromium_headless_shell-1260`). Inputs matched
the pinned bytes/SHA-256 (`6bf46802…` row 1 9,782 B; `6a76cacc…`/`765ba504…`
row 2 3,302/9,974 B; `03ecec3b…` row 3 234,816 B; row 4 18 `TEST-*.xml`/938,743
B (36 files/945,561 B); `186394cc…` row 5 14,774 B). Every variant ran with
`--title "Host <PDF>"`: baseline `--out report.html --json`; default PDF
`--out report-default.html --pdf default.pdf --json`; and opt-in sandbox
`--out report-sandbox.html --pdf sandbox.pdf --json --pdf-sandbox`. All six
variants and all 18 CLI runs passed (`PDF SANDBOX ROW 1 OK` through `PDF
SANDBOX ROW 5 OK`): exit 0, empty stderr, five expected files per variant
(`report.html`, `report-default.html`, `default.pdf`, `report-sandbox.html`,
`sandbox.pdf`), no `.tmp`/partial/extra files, and input bytes/SHA unchanged
before and after each variant.

Default `--pdf` stayed unchanged vs the recorded baseline (implementation-start
`pdf-size-warning` host record and the recorded paper-host default PDFs): every
default PDF was valid (`%PDF-`/`%%EOF`), A4 MediaBox **595.91998×842.88 pt**,
content insets left/bottom **33.75 pt**, right **34.1817 pt**, top **34.1456
pt** (12 mm nominal 34.0157 pt, within ±2 pt), and matched the recorded
baseline on page count, image count, MediaBox, insets, byte length and
normalized extracted text (whole text and per-page; normalized text SHA-256
equal per variant: row 1 `f4d4dd45…`, row 2 JSON `f9bf521d…`, row 2 NDJSON
`464a0729…`, row 3 `4269e25c…`, row 4 `1471ef9d…`, row 5 `07be4c80…`). Default
PDF byte lengths: row 1 **124,538 B** (5 pages / 2 images), row 2 JSON
**117,264 B** (4/1), row 2 NDJSON **118,027 B** (4/1), row 3 **286,131 B**
(45/0), row 4 **363,256 B** (63/0), row 5 **148,942 B** (10/0). Chromium PDF
SHA-256 differs across launches (metadata/IDs) and was not asserted equal.
Default report HTML and `--json` summary bytes/SHA-256 were byte-identical to
the recorded baseline and identical across the baseline, default-PDF and
sandbox runs: reports row 1 100,218 B `5c646464…`, row 2 JSON 82,041 B
`c0aec989…`, row 2 NDJSON 82,317 B `0f6229f3…`, row 3 292,553 B `c24e818c…`,
row 4 287,654 B `100bc0b6…`, row 5 104,768 B `9dd4494e…`; summaries 3,497 B
`114398c0…`, 2,191 B `d0dc05ea…` for both row 2 inputs, 73,582 B `ffcf5697…`,
44,080 B `77559d16…`, 11,166 B `808c41c0…`. Default email bytes were verified
with fixed-clock `renderEmail(summary, { title: 'Host email', reportName:
'report.html', now: 2026-11-20T09:30:00.000Z })` from the built `dist/index.js`
on each parsed `--json` summary and matched the recorded S16 host baseline full
SHA-256: row 1 4,929 B `6c807ba61f69…`, row 2 JSON/NDJSON 4,963 B
`b6b4a9c86287…`, row 3 4,699 B `8a43b7eea5fe…`, row 4 4,697 B
`24c37590102f…`, row 5 4,476 B `17ae046c90f4…`. `--version` stayed `0.10.0`
(7 B) and `--capabilities` stayed 1,464 B `fa405b04…`.

Optional `--pdf-sandbox` smoke ran on all six variants on this supported
Windows host (Windows OS sandbox, no Linux root/user-namespace constraint): all
six exited 0 with empty stderr and wrote valid `%PDF-`/`%%EOF` PDFs with the
same pages, images, A4 MediaBox, insets, byte length and normalized extracted
text as the default run (row 1 124,538 B 5/2; row 2 JSON 117,264 B 4/1; row 2
NDJSON 118,027 B 4/1; row 3 286,131 B 45/0; row 4 363,256 B 63/0; row 5
148,942 B 10/0), no fallback (single launch, exit 0 with sandbox requested),
and report/summary bytes equal to the baseline; sandbox PDF SHA-256 differed
from default only by Chromium metadata/IDs (recorded for information in
change evidence, never asserted). Linux non-root proof and the
root/sandbox-restricted negative control were separate tasks 5.1/5.2 recorded
in `openspec/changes/archive/2027-01-02-pdf-os-sandbox/sandbox-evidence.md`, not part of this
host-row record.

| Row | Host pin | Input | Result and measured values |
| --- | --- | --- | --- |
| 1 — Seed-Test legacy JSON | `adessoSE/Seed-Test` branch `AI-integration-prototype` at `ce2cad890bfda23f49cb9b2c47182f49df846f20` | story JSON 9,782 B | **Pass.** Report 100,218 B `5c646464…`, summary 3,497 B `114398c0…`, email 4,929 B `6c807ba6…`; default and `--pdf-sandbox` PDFs 124,538 B 5p/2i, A4 MediaBox/insets unchanged. |
| 2 — Cucumber legacy JSON and Messages | official `@cucumber/cucumber@13.3.0`; `out.json` 3,302 B and `out.ndjson` 9,974 B | legacy JSON and Messages | **Pass.** JSON report 82,041 B `c0aec989…`, NDJSON 82,317 B `0f6229f3…`; both summaries 2,191 B `d0dc05ea…`, emails 4,963 B `b6b4a9c8…`; default and `--pdf-sandbox` PDFs 117,264 B / 118,027 B, both 4p/1i. |
| 3 — Playwright movies-app | `debs-obrien/playwright-movies-app` at `5d2cdf08e12a454132b6c86b3f72718d257ca460` | `playwright.json` 234,816 B | **Pass.** Report 292,553 B `c24e818c…`, summary 73,582 B `ffcf5697…`, email 4,699 B `8a43b7ee…`; default and `--pdf-sandbox` PDFs 286,131 B 45p/0i. |
| 4 — JUnit XML | `spring-projects/spring-petclinic` at `500158f732419217507c7656904b8e6aa1bcc0d6` | 18 Surefire XMLs / 938,743 B | **Pass.** Report 287,654 B `100bc0b6…`, summary 44,080 B `77559d16…`, email 4,697 B `24c37590…`; default and `--pdf-sandbox` PDFs 363,256 B 63p/0i. |
| 5 — Cucumber JSON from Cucumber-JVM | `cucumber/cucumber-jvm-examples` at `f71480fba12239cc10c8d1a87fab69cfcf31686c` (`calculator-java-junit-jupiter` module) | `cucumber.json` 14,774 B | **Pass.** Report 104,768 B `9dd4494e…`, summary 11,166 B `808c41c0…`, email 4,476 B `17ae046c…`; default and `--pdf-sandbox` PDFs 148,942 B 10p/0i. |

Limitations: built CLI not packed tarball; host suites/Maven/Docker not re-run
and pinned native 0.8.0 inputs reused (hash-verified); Chromium-only on Windows;
host inputs English; Chromium PDF SHA-256 not byte-deterministic (shape/page
count/images/MediaBox/insets/byte length/normalized text compared, SHA recorded
for information only); default compared against the recorded implementation-start
baseline default PDFs and host record, not a freshly re-rendered pre-change
Chromium PDF; sandbox smoke is supplementary Windows behavior, not the Linux
proof; email compared via fixed-clock `renderEmail` to the recorded S16 host
baseline; temporary evidence root removed. Full per-row details, exact commands,
hashes and results in `openspec/changes/archive/2027-01-02-pdf-os-sandbox/evidence.md` (task 5.4).

## Tagged PDF host-row check (2027-01-01, `tagged-pdf` B-027, issue #52)

**`tagged-pdf` (opt-in Chromium tagged PDF `--pdf-tagged`/`PdfOptions.tagged`,
B-027, issue #52) host-row check (2027-01-01, HEAD `a8f96f1`; built
`dist/cli.js` 517,367 B, SHA-256
`a0796b0e77ce3a1cc636b4a26b9232063d8850ae4b7f6cded3ff6b46738d9832`, ceiling
527,714 B; built `dist/index.js` 441,299 B, SHA-256
`e3e7540c80bba1d06d606f9cb323317498e165bcd30fd571a252563c1f30b603`; built
compat `dist/compat/cucumber-html-reporter.js` 18,761 B, SHA-256
`8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` unchanged;
not a packed tarball).** All five required rows (six input variants: row 1
Seed-Test story JSON, row 2 `out.json` and `out.ndjson`, row 3 Playwright JSON,
row 4 Surefire directory, row 5 Cucumber-JSON) were checked on the built
`dist/cli.js` copied into a temporary host sandbox with the pinned 0.8.0 host
inputs reused read-only from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker were not
re-invoked because the pinned producer artifacts are unchanged and were
hash/byte-verified before and after; evidence root
`%TEMP%\tolkira-0110-tagged-pdf-hosts` temporary, outputs, scripts and
`results.json` not committed and the temporary root removed after recording; no
host repo modified). Host: Windows 11 Pro `10.0.26300` x64 (`win32`), Node
`v26.15.1`, npm `12.2.3`, OpenSpec `2.5.0`, Playwright/`playwright-core`
`1.66.1`, Chromium headless shell `161.0.8219.4`
(`chromium_headless_shell-1260`). Host sandbox: temporary `sandbox\` under the
evidence root with an offline `npm install` of Tolkira's runtime dependencies
(`@cucumber/messages` `35.0.0`, `fast-xml-parser` `5.12.2`, `markdown-it`
`15.3.0`) plus the optional peer `playwright-core@1.66.1` (17 packages total),
and the built `dist/` and `package.json` copied into
`sandbox\node_modules\tolkira` (copy SHA-256 equals the built CLI above); every
run executed from that temp copy with cwd in the sandbox (`playwright-core`
resolved inside `sandbox\node_modules`, headless shell reused from the shared
pinned Playwright browser cache at `chromium_headless_shell-1260`, no repo
module resolution, no repo input/output writes) and all outputs stayed under
the temporary variant directories.

Inputs matched the pinned bytes and full SHA-256 before and after every
variant: row 1 story JSON 9,782 B
`6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c`; row 2
`out.json` 3,302 B
`6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66` and
`out.ndjson` 9,974 B
`765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6`; row 3
`playwright.json` 234,816 B
`03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b`; row 4
Surefire directory 18 `TEST-*.xml` = 938,743 B (36 files = 945,561 B; sorted
name/per-file-SHA aggregate
`bbb609ad8245d443923e2ece8244cc128fef494a89df750a0dec4fc1dd459ba6`); row 5
`cucumber.json` 14,774 B
`186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095`.

Commands (run from the sandbox cwd using the copied built CLI
`node_modules\tolkira\dist\cli.js`, `<input>` = the pinned input above, `<dir>`
= `%TEMP%\tolkira-0110-tagged-pdf-hosts\<slug>`, all with
`--title "Host <PDF>"`):

1. baseline report/summary:
   `node node_modules\tolkira\dist\cli.js <input> --out <dir>\report.html --json --title "Host <PDF>"`;
2. default PDF: same with
   `--out <dir>\report-default.html --pdf <dir>\default.pdf`;
3. tagged PDF: same with
   `--out <dir>\report-tagged.html --pdf <dir>\tagged.pdf --pdf-tagged`;
4. custom paper: same with
   `--out <dir>\report-100x150.html --pdf <dir>\paper-100x150.pdf --pdf-paper 100x150`;
5. tagged custom paper: same with
   `--out <dir>\report-100x150-tagged.html --pdf <dir>\paper-100x150-tagged.pdf --pdf-paper 100x150 --pdf-tagged`;
6. tagged footer/header/page numbers: same with
   `--out <dir>\report-footer-tagged.html --pdf <dir>\footer-tagged.pdf --pdf-footer "Confidential Host <PDF>" --pdf-header --pdf-page-numbers --pdf-tagged`;
7. tagged sandbox: same with
   `--out <dir>\report-sandbox-tagged.html --pdf <dir>\sandbox-tagged.pdf --pdf-sandbox --pdf-tagged`.
Row 2 `out.json` additionally ran the narrow-paper pair with
`--out <dir>\report-30x150.html --pdf <dir>\narrow-30x150.pdf --pdf-paper 30x150`
and the same tagged `--out <dir>\report-30x150-tagged.html --pdf
<dir>\narrow-30x150-tagged.pdf --pdf-paper 30x150 --pdf-tagged`. Every CLI
invocation (44/44 across the six variants) exited 0 with 0-byte stderr and
stdout equal to the variant's recorded summary JSON (baseline report `--json`
stdout); every report file matched the recorded baseline report bytes/SHA.

Default `--pdf` matched the pre-change landed baseline: byte length,
page/image counts, MediaBox, insets and raw extracted text/page texts matched
the read-only landed `pdf-paper-size` host-row baseline `default.pdf` files
(also recorded by `pdf-size-warning`/`pdf-os-sandbox`: row 1 124,538 B 5p/2i;
row 2 JSON 117,264 B 4p/1i; row 2 NDJSON 118,027 B 4p/1i; row 3 286,131 B
45p/0i; row 4 363,256 B 63p/0i; row 5 148,942 B 10p/0i; A4 MediaBox
595.91998×842.88 pt; insets left/bottom 33.75 pt, right 34.1817 pt, top
34.1456 pt, within ±2 pt of 34.0157 pt) and carried zero structure markers
(`/StructTreeRoot`, `/MarkInfo`, `/Marked true`, `/StructParents`, `/ParentTree`,
`/StructElem` all 0). Report HTML and `--json` summary bytes/SHA-256 matched the
recorded baseline on every variant (reports 100,218 B `5c646464…`, 82,041 B
`c0aec989…`, 82,317 B `0f6229f3…`, 292,553 B `c24e818c…`, 287,654 B `100bc0b6…`,
104,768 B `9dd4494e…`; summaries 3,497 B `114398c0…`, 2,191 B `d0dc05ea…` for
both row 2 inputs, 73,582 B `ffcf5697…`, 44,080 B `77559d16…`, 11,166 B
`808c41c0…`) and stayed identical across every run. No `.tmp`, partial, extra
or missing files remained: 13 expected files per variant, 17 on row 2
`out.json`; all 38 PDFs were valid `%PDF-`/`%%EOF`, had 12 mm insets within ±2 pt
and no `about:blank`, `chrome://`, browser `Page N of M`, evidence/output path
or file name leak.

| Variant (row) | Input | Default A4 PDF (bytes · pages/images · text SHA-256) | `--pdf-tagged` A4 PDF (bytes · +Δ · pages/images · text SHA-256) | Tagged markers `/StructTreeRoot`/`/MarkInfo`/`/Marked true`/`/StructParents`/`/ParentTree`/`/StructElem` |
| --- | --- | --- | --- | --- |
| `row1-story` (1) | story JSON 9,782 B | **124,538** · 5/2 · `fe386af7dfa9a74878191b8a1e696b9dbb9a074e78ba3523b1f8fe7cbd0e3128` | **167,568** (+43,030, +34.6%) · 5/2 · same | 2/2/1/5/3/353 |
| `row2-out-json` (2) | `out.json` 3,302 B | **117,264** · 4/1 · `a6d9541072ec2f1d128c6d6205e6df78502ee5bae5cfad526142e22ef3e90b9e` | **148,236** (+30,972, +26.4%) · 4/1 · same | 2/2/1/4/3/258 |
| `row2-out-ndjson` (2) | `out.ndjson` 9,974 B | **118,027** · 4/1 · `6fa67af5cbbf3a029da72e7ba9e04b9566c790badd33f5c9c14444caed1952e4` | **151,218** (+33,191, +28.1%) · 4/1 · same | 2/2/1/4/3/278 |
| `row3-playwright` (3) | `playwright.json` 234,816 B | **286,131** · 45/0 · `8dd438c27c96f3218a93d2d67781b4956aee5443d61598f832e003184fe1a58f` | **689,000** (+402,869, +140.8%) · 45/0 · same | 2/2/1/45/3/3371 |
| `row4-surefire` (4) | 18 XMLs 938,743 B | **363,256** · 63/0 · `aa29b2aaa97f0f29dc5fe7f90958154e27006725b77435c506fbd78ee9a092b3` | **640,301** (+277,045, +76.3%) · 63/0 · same | 2/2/1/63/3/2222 |
| `row5-cucumber` (5) | `cucumber.json` 14,774 B | **148,942** · 10/0 · `3520aeea2885d4f912154864615e3bd6371390c0d400220101904db873ba10c6` | **249,748** (+100,806, +67.7%) · 10/0 · same | 2/2/1/10/3/824 |

All default and tagged PDFs kept the same pages, MediaBox, insets, embedded
image counts and whitespace-normalized whole/per-page extracted text; tagged
PDFs added `/StructTreeRoot`, `/MarkInfo` with `/Marked true`, `/StructParents`,
`/ParentTree` and `/StructElem` markers on every variant (default zero).
Sibling composition with `--pdf-tagged` also passed on all variants:
`--pdf-paper 100x150` (untagged/tagged pair; baseline shape 283.91998×426 pt,
pages/images 12/2, 10/1, 10/1, 141/0, 233/0, 24/0, byte pairs
133,513->176,185, 125,470->155,904, 125,139->157,835, 405,812->819,192,
547,676->844,771, 167,451->270,386 B; same normalized text/insets/images, markers
present only tagged), narrow `--pdf-paper 30x150` on row 2 `out.json` (untagged
131,634 B -> tagged 164,214 B, both 40p/1i, MediaBox 85.919998×426 pt, same
normalized text; markers present only tagged; documented narrow-paper limit),
tagged `--pdf-footer "Confidential Host <PDF>" --pdf-header --pdf-page-numbers`
(185,695 / 165,882 / 168,873 / 714,369 / 668,931 / 270,568 B; pages/images equal
default; on every page normalized text equaled default page text plus literal
escaped header `Host<PDF>`, footer `ConfidentialHost<PDF>` and unbroken `N/M`;
no double-escaped entities; markers present), and tagged `--pdf-sandbox` on the
Windows OS sandbox (167,568 / 148,236 / 151,218 / 689,000 / 640,301 / 249,748 B;
exit 0, empty stderr, same pages/MediaBox/insets/images/normalized text as
default, markers present, report/summary unchanged).

Tagged PDFs stayed below the default 10 MB advisory warning threshold in these
host runs, so no size warning was emitted (the shared `--max-size` warning
composition remains covered by the focused/e2e tests and landed sibling host
records). Limitations: built CLI not a packed tarball; host suites, Maven and
Docker were not re-invoked and pinned native 0.8.0 inputs were reused and
hash-verified; Chromium-only on Windows; host inputs are English (German/API
parity covered by the e2e fixture specs); `--pdf-tagged` is best-effort Chromium
structure, not a PDF/UA, WCAG or Section 508 compliance claim, with no guarantee
of complete/correct reading order, alt text, headings, lists, tables, links,
attachments or screen-reader behavior and no automatic report-HTML remediation;
manual reading-order/screen-reader validation remains required; an engine that
accepts but ignores `tagged` is not runtime-detected (Tolkira parses no PDF
structure) and the marker assertions apply to the supported Playwright/Chromium
versions above; Chromium PDF SHA-256 is not deterministic across runs
(shape/pages/MediaBox/insets/images/bytes/normalized text compared, never
cross-run hashes); default baseline was compared against the read-only landed
`pdf-paper-size` host default PDFs and recorded baseline values, not a fresh
pre-change render; narrow `30x150` composition was run only on row 2 `out.json`;
no host screenshots/browser smoke were re-run for this PDF-focused row (report
HTML bytes were unchanged and the three-engine e2e gate covers browsers);
temporary evidence root removed. Full per-row details, commands, full hashes,
marker counts and sandbox pins in `openspec/changes/archive/2027-01-02-tagged-pdf/evidence.md`
(task 5.3).

## Email default heading wrap host-row check (2027-01-02, `email-default-wrap` B-099)

**`email-default-wrap` (shared failed-heading wrap `h2{overflow-wrap:anywhere}`
in every email, B-099) host-row check (2027-01-02, HEAD `314383a` [production
`5fb7add`, docs/pins `8991deb`, test-only lint fix `314383a`; a concurrent
test-only re-pin `7187904` landed while recording evidence and left the built
bundles unchanged]; built `dist/cli.js` 517,307 B, SHA-256
`0e3aa729fce897aeb8a6e0bc9798afdf5f798de6061e7343b081b22b250b2170`, ceiling
527,653 B; built `dist/index.js` 441,239 B, SHA-256
`845af4b7637983eb31e1b5be8ad1f04651d3a99e09c4cf81c2b3cd97bb06bf25`; built compat
`dist/compat/cucumber-html-reporter.js` 18,761 B, SHA-256
`8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` unchanged;
not a packed tarball).** All five required rows (seven input variants: row 1
Seed-Test story JSON + group-mode directory, row 2 `out.json` + `out.ndjson`,
row 3 Playwright JSON, row 4 Surefire directory, row 5 Cucumber-JSON) were
checked on the built `dist/cli.js` with the pinned 0.8.0 host inputs reused
read-only from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker were not
re-invoked because the pinned producer artifacts are unchanged; inputs
hash/byte-verified before and after every run; evidence root
`%TEMP%\tolkira-0110-email-wrap-hosts` temporary; outputs, scripts and
`results.json` not committed and the temporary root removed after recording; no
host repo modified). Host: Windows 11 Pro `10.0.26300` x64, Node `v26.15.1`, npm
`12.2.3`, Playwright `1.66.1`, Chromium `161.0.8219.4`, Firefox `162.0.1`,
WebKit `27.2`. Inputs matched the pinned bytes/SHA-256 (`6bf46802…` row 1 story
9,782 B; row 1 group 8,956 B `fb673660…` + 9,033 B `91554b1e…`; row 2
`6a76cacc…` 3,302 B / `765ba504…` 9,974 B; row 3 `03ecec3b…` 234,816 B; row 4 36
files / 18 `TEST-*.xml` = 938,743 B, 945,561 B total, byte-identical to the
0.10.0 matrix input copy; row 5 `186394cc…` 14,774 B).

Reference provenance: exact 0.10.0 email files are not committed in the repo.
The 0.10.0 recorded reference used here is the released candidate host-matrix
evidence root `%TEMP%\tolkira-0100-host-matrix-20261231\out-final` (2026-12-31
HEAD `cc34c3b`; 0.10.0 candidate `tolkira@0.10.0`, whose recorded fixed-clock
emails are listed in the 0.10.0 host-matrix section above) plus the 0.10.0
B-025 email-metadata host root `%TEMP%\tolkira-email-metadata-hosts\out`: 146
stored reference files were checked against their recorded bytes/SHA-256 in
`results-final.json` / `results.json` (all matched) before comparison, and the
clean-installed `final-env` `tolkira@0.10.0` package (`dist/cli.js` 511,678 B
`6fe87597…`, `dist/index.js` 438,882 B `7437e458…`) supplied an independent
0.10.0 CLI/API reference for derived German and 6-key metadata runs. Fixed clock
`2026-11-20T09:30:00.000Z`, title `Host email`; fixed `--out` basename
`email-report.html` for the fixed-clock email runs, `report.html` for the B-025
metadata composition runs; `results.json`: **554 checks, 0 failures**.
Metadata-free default fixed-clock email vs 0.10.0 reference:

| Variant (row) | Default 0.10.0 email (B / SHA-256) | New default email (B / SHA-256) | Delta | Rule-removed equals 0.10.0 |
| --- | --- | --- | ---: | --- |
| row1 story (1) | 4,935 · `8a50ccd91afc…` | **4,962** · `a6a3a05f11d1…` | +27 B | yes |
| row1 group (1) | 4,934 · `220c1523a795…` | **4,961** · `7887008aa35e…` | +27 B | yes |
| row2 legacy (2) | 4,969 · `fd83a37e9924…` | **4,996** · `94341ed340fa…` | +27 B | yes |
| row2 Messages (2) | 4,969 · `fd83a37e9924…` | **4,996** · `94341ed340fa…` | +27 B | yes |
| row3 Playwright (3) | 4,705 · `3f22cb4c3439…` | **4,732** · `7720caf08e8e…` | +27 B | yes |
| row4 JUnit XML (4) | 4,703 · `08b632884a83…` | **4,730** · `0575967c7818…` | +27 B | yes |
| row5 Cucumber-JVM (5) | 4,482 · `0c60455ee573…` | **4,509** · `c57b9456d416…` | +27 B | yes |

Byte-diff proof: every metadata-free default email differs only by the single
27-byte `h2{overflow-wrap:anywhere}\n` line immediately before `</style>`;
removing that line yields the 0.10.0 reference byte-for-byte on all seven
variants (exact +27 B delta, one rule occurrence, rule immediately before
`</style>`, no inline h2 `overflow-wrap`, no duplicate/conflicting rule).
`--meta` without `--email-meta` (metadata-off) and `--email-meta` with no
`--meta` (empty metadata) emails equal the new default output byte-for-byte on
all seven variants, and their rule-removed bytes equal the 0.10.0 references
(+27 B). `--email-errors` metadata-free row 2 legacy raw 5,221 -> **5,248** B
(`5e2539a6…`) and `--redact-paths` 5,134 -> **5,161** B (`71a277e1…`), both
+27 B with rule-removed bytes equal to 0.10.0. Emails rendering a non-empty
metadata block are **byte-identical** (0 B delta, equal SHA-256) to their 0.10.0
references in English and German, for the 0.10.0 3-key metadata block on rows
1 story / 2 legacy / 4 and the 6-key escaped metadata block of the B-025 host
run on six variants, including `--email-errors --email-limit 1` composition;
each carries exactly one shared rule, no duplicate and no inline wrap:

| Variant | 3-key metadata en / de (B · SHA-256) | 6-key metadata en / de / errors (B · SHA-256) |
| --- | --- | --- |
| row1 story | 5,511 `4d66dcdf13d8…` / 5,603 `81672ff641f2…` | 5,937 `4c8e901806a0…` / 6,029 `fe8bc2b0b78b…` / 6,055 `56b5fdc1a1a8…` |
| row1 group | en 5,510 `4e851e8b0adc…` (installed 0.10.0 API; no stored 3-key/de) | no stored 6-key reference |
| row2 legacy | 5,545 `6e90ff6468db…` / 5,638 `0aa549215cd5…` | 5,971 `fea453d969e4…` / 6,064 `f4f4e475e23e…` / 6,221 `7b22c0a61d1e…` |
| row2 Messages | no stored 3-key reference | 5,971 `fea453d969e4…` / 6,064 `f4f4e475e23e…` / 6,221 `7b22c0a61d1e…` |
| row3 Playwright | no stored 3-key reference | 5,707 `acc94b54fe46…` / 5,803 `1173d2ce71dc…` / 5,678 `2b054cd51532…` |
| row4 JUnit XML | 5,279 `7990eac6ed76…` / 5,375 `1e9321530aec…` | 5,705 `7ee8b1056272…` / 5,801 `0f5e3df6ed87…` / 5,676 `f6b60ce314b9…` |
| row5 Cucumber-JVM | no stored 3-key reference | 5,484 `5bcad807b120…` / 5,559 `922c6b9035a2…` / 5,455 `0f0287a866f7…` |

Reports under `--email-meta` stay byte-identical to 0.10.0 (`email-report.html`
on the stored 3-key rows and installed 0.10.0 CLI on the six 6-key
compositions) and `--json` stdout is unchanged by the flag. Report/JSON/CI
without metadata are unchanged: for all seven variants the baseline run
(`--out report.html --json --details --ci markdown --ci-out ci.md --index
report.md --manifest manifest.json`), static run, German (`--locale de`)
report/JSON and the email run's `email-report.html` / `summary-email.json` are
byte-identical to the stored 0.10.0 candidate files (all matching recorded
hashes). Key email-run report / plain summary / CI hashes: row1 story 100,200 B
`1ca20fea7f54…` / 3,497 B `114398c08b7d…` / 512 B `609618e5a990…`; row1 group
118,899 B `db7b9b23fe74…` / 4,446 B `94ae7bd7ad97…` / 513 B `34ebd355ac62…`;
row2 legacy 82,023 B `74053da0388e…` / 2,191 B `d0dc05eab649…` / 664 B
`e732b4643863…`; row2 Messages 82,299 B `72abd9672122…` / 2,191 B
`d0dc05eab649…` / 664 B `e732b4643863…`; row3 292,535 B `bdc7147b733c…` /
73,582 B `ffcf5697e8b6…` / 483 B `1283d8664583…`; row4 287,636 B
`602a61ec6565…` / 44,080 B `77559d167e15…` / 541 B `aee4f31e1b6c…`; row5
104,750 B `b6c32aa67c11…` / 11,166 B `808c41c04c08…` / 342 B `8f31148fa6db…`.
Baseline default report/details summary/manifest are likewise unchanged (e.g.
row1 story 100,212 B `82b77fdefaa2…` / 3,675 B `dee780a791be…` / 1,006 B
`d667f2fac42c…`; row2 legacy CI 664 B; row4 CI 541 B; row5 CI 342 B).
`--help` 4,168 B `8fb22b03…`, `--capabilities` 1,464 B `fa405b04…`,
`--version` 7 B `dc24feb5…` unchanged.

German default email: all seven metadata-free German default emails
(`--locale de --title "Host email"`) were checked against the installed 0.10.0
CLI/API reference and show the same +27 B / rule-removed-equal proof (row1
story 5,029 -> **5,056** B `bf4810674513…`, row1 group 5,029 -> 5,056 B
`99a84f0c0a8f…`, row2 both 5,064 -> **5,091** B `d486bcba7bf1…`, row3 4,803 ->
**4,830** B `e3f34c1e423a…`, row4 4,801 -> **4,828** B `aa2fc5d50161…`, row5
4,559 -> **4,586** B `8a66ebdd1036…`), with report/JSON unchanged. Browser
smoke: `npx playwright test test/e2e/email-wrap.spec.ts --workers=3
--reporter=line` — **9 passed (9)** in 37.2 s across Chromium `161.0.8219.4`,
Firefox `162.0.1` and WebKit `27.2` (3 tests x 3 engines, no engine skipped):
German metadata-free default email at 320x900 with injected wide/DejaVu-like
metrics and 200 % text, rendered-metadata English/German, and metadata-off/empty
German cases; all assert failed h2 `overflow-wrap:anywhere`, word-internal
`Fehlgeschlagen` break across >=2 line rects, document horizontal overflow
<=1 px, heading inside card/viewport, title/heading/scenario/counts/report note
visible and no scripts/links/images/remote requests.

CMP parity (per `docs/agents/review.md`; local pinned tools/research read-only,
in required order): (1) official `@cucumber/html-formatter@24.4.0` (local
`%TEMP%\cmp-official` install with `@cucumber/messages@35.0.0`): no bin/CLI and
no email artifact; `email`/`mailto` hits in bundled JS are markdown autolink
helpers, not email reporting; CSS has no `overflow-wrap`/`word-break`/
`word-wrap`; no email output to compare, no regression. (2) Allure 3 mail:
local `allure@3.22.1` CLI install does not bundle the optional
`@allurereport/plugin-mail`; pinned research snapshot
(`%TEMP%\tolkira-research\allure3-mail-*.ts` and `allure-mail-*.md`,
`@allurereport/plugin-mail` 3.33.0 source) renders 640 px MJML `mail.html`
from stats, pass rate, duration, optional report link, async CI
build/branch/PR probing and failed/broken names with shortened errors (default
`maxFailed` 20, no locale); its render code has zero `overflow-wrap`/`word-wrap`/
`word-break`/`hyphens`, stats use `white-space:nowrap`, and failed rows have no
anywhere-wrap rule; Tolkira intentionally differs (600 px offline table,
explicit `--email-meta`, no report link/CI probing/preheader/MJML, 5 default
failed rows, `en`/`de`) and now closes the failed-heading wrap gap for default
emails too; no regression. (3) MCHR `multiple-cucumber-html-reporter@4.6.0`
(local `%TEMP%\cmp-mchr`): `emailReport`/`--email` writes `email-report.html`
with KPIs/statistics/top-five slowest, 960 px max-width, embedded Tailwind +
CDN Font Awesome, localized incl RTL; `email.liquid` has zero `overflow-wrap`/
`word-wrap`/`word-break`/`hyphens`, uses `overflow-x:auto` wrappers,
`overflow:hidden` and `white-space:nowrap` stats/durations, and has no failed
list/heading; no narrow-width unbreakable-heading wrap guarantee, deliberate
no-CDN/no-slowest-list differences unchanged. (4) classic
`cucumber-html-reporter@7.2.0` (local pinned research install
`%TEMP%\opencode\parity-2026-11\cucumber-html-reporter`): no email option/
artifact (`emailReport`/`--email`/`mail.html` absent); its report templates
carry legacy Bootstrap hierarchy `word-wrap`/`word-break` rules and one
`overflow-wrap` in the bootstrap report template only; no email to compare and
the compat shim adds no email output. (5) Playwright `1.66.1` (local pinned
`node_modules/playwright` + `playwright-core`; host row 3 uses 1.62.1): no
official email reporter or email artifact; `lib/reporters` has no mail/email
output, local `word-wrap`/`word-break` hits are in dashboard/trace-viewer/
CodeMirror UI assets; the third-party `playwright-mail-reporter` (SMTP, result
link/details) is not official. No regression or new parity gap; differences
are documented non-goals; no durable follow-up issue or backlog item needed (no
remote issue opened).

Limitations: built `dist/cli.js`, not a packed tarball; host suites/Maven/Docker
were not re-run (pinned native inputs reused, hash-verified read-only and
unchanged); exact 0.10.0 email bytes live only in local temporary evidence roots
(hash/byte-verified against recorded hashes before use) and are not committed;
row 1 group has no stored 0.10.0 non-empty metadata reference (checked via
installed 0.10.0 API) and no stored 6-key metadata reference; German
metadata-free default reference was derived from installed 0.10.0 CLI/API (no
0.10.0 German default host email stored); browser smoke uses the
fixture-generated German default email in all three engines at 320 px/200 %
wide metrics, not a real-host browser render; CMP Allure 3 mail was inspected
from the pinned source snapshot because `@allurereport/plugin-mail` is not
installed in the local `allure@3.22.1` CLI (no live MJML render); MCHR/official/
classic/Playwright CMP was static template/source/package inspection; no host
screenshots, PDF or report-browser rows were re-run because report HTML/PDF
outputs are unchanged and covered by the landed sibling records/e2e gate. Full
per-row details, commands, full hashes and results:
`openspec/changes/archive/2027-01-02-email-default-wrap/evidence.md` (task 5.2).

## 0.11.0 release host matrix (2027-01-02, final-final tarball HEAD `0fc4d88`; earlier candidate HEAD `2b97b9f` and pre-Writer HEAD `765abc2` kept as history)

**Final-final confirmation (2027-01-02, HEAD `0fc4d88`):** the required rows
1–5 (seven variants) plus the Seed-Test CJS/ESM compat shim were re-run and
**PASSED** on the final-final packed `tolkira-0.11.0.tgz` — **456,730 B**,
**106 entries**, **0 `.map`**, SHA-256
`413a447c7a7b7ecfb8aae2f159bd81d606ba2c99c49b059f4a2ca267d49b66db`, shasum
`e16bfeec134149192199b9fe646e79ab821f9639`, `package.json` `0.11.0`, clean HEAD
`0fc4d88a5f73f0f59980fec4f164a6080a0ba3f9`. Offline isolated sandbox install
(`npm install <tarball> --ignore-scripts --no-audit --no-fund --offline`, 17
packages, no repo link; optional `playwright-core@1.66.1` added offline only
after non-PDF rows; `--version` 7 B `0.11.0\n` `795d6bc7…`; `--help` 4,168 B
`8fb22b03…`; bare usage exit 2 same 4,168 B stderr; `--capabilities` 1,464 B
`6efc95e8…`, 0.11.0 schema 1 summary schema 2 en/de; caps+options exit 2).
Same host pins/engine: Windows 11 Pro `10.0.26300` x64, Node `v26.15.1`, npm
`12.2.3`, Playwright/`playwright-core` `1.66.1`, Chromium `161.0.8219.4`;
pinned inputs `%TEMP%\tolkira-0.8.0-host-row1`..`row5` reused read-only and
hash/byte-verified; 105 stored 0.10.0 files hash-verified; host
suites/Maven/Docker not re-invoked. Runtime outputs are identical to the
earlier candidates below and stored 0.10.0 baselines: report/static/German/
baseline/email-report HTML, summaries, CI, index and compat outputs
byte-identical; default email +27 B rule-removed-equal (German/`--email-errors`
likewise); 70 metadata-block email composition checks 0 B byte-identical;
manifests same length normalized-equal except required `tool.version` 0.11.0;
history normalized-equal (run ids/timestamps only, same lengths); `--fail-on`
gates, redaction tokens 0, details misuse, slowest, 35 HTML files, API
non-PDF/PDF parity, 42 Chromium checks (16 temp screenshots), PDF
default/Letter/100x150/fractional/narrow/tagged/sandbox/footer/German/shared
`--max-size` warnings all pass with the same sizes/markers/shapes. Packed
tarball delta vs 456,579 B (`2b97b9f`) is **only `docs/README.md` and
`llms.txt` content** (llms 10,627→10,832 B `a90f9c78…`→`8d83fb1f…`;
docs/README 2,822→3,058 B `2bebdcb4…`→`968c6989…`; compressed tarball
456,579→456,730 B; `README.md`, `SECURITY.md` and runtime `dist/*` entries
byte-identical); the intermediate 456,683 B tarball after `b31d687` was
docs-only and is superseded. Final evidence root
`%TEMP%\tolkira-0110-host-matrix-final3-20270102` removed. Accurate count:
**860 output files = 158 PDFs + 702 non-PDF files** (700 scanned product text
files + 2 compat harness `result.json` files; 530 HTML, 102 JSON, 35 MD, 35
TXT, 158 PDF), 0 forbidden path leaks, 0 `.tmp` leftovers, all result JSONs 0
failures. `npm run hygiene`, `git diff --check` and
`npm run release:housekeeping` pass on the working tree (tarball unchanged at
456,730 B, +4.5 % over the 436,975 B published 0.10.0 baseline; releasedocs ok).
Detailed final-final section appended in
[`release-host-matrix.md`](../openspec/changes/archive/2027-01-02-email-default-wrap/release-host-matrix.md).

**Earlier Writer-pass candidate confirmation (2027-01-02, HEAD `2b97b9f`; tarball 456,579 B; superseded for final tarball):** the required rows 1–5
(seven variants) plus the Seed-Test CJS/ESM compat shim were re-run and
**PASSED** on the final packed `tolkira-0.11.0.tgz` — **456,579 B**, **106
entries**, **0 `.map`**, SHA-256
`1618df4708941d2127309d1fff6517388f6c314b5a6e3789450db4354f8be319`, shasum
`f65c575e4e746201ddd67862161af6ed58a71852`, `package.json` `0.11.0`, clean HEAD
`2b97b9ff8dc0489bd6dc608353780ab9dc0632b2`. Offline isolated sandbox install
(`npm install <tarball> --ignore-scripts --no-audit --no-fund --offline`, 17
packages, no repo link; optional `playwright-core@1.66.1` added offline only
after non-PDF rows; `--version` 7 B `0.11.0\n` `795d6bc7…`; `--help` 4,168 B
`8fb22b03…`; bare usage exit 2 same 4,168 B stderr; `--capabilities` 1,464 B
`6efc95e8…`, 0.11.0 schema 1 summary schema 2 en/de; caps+options exit 2).
Same host pins/engine: Windows 11 Pro `10.0.26300` x64, Node `v26.15.1`, npm
`12.2.3`, Playwright/`playwright-core` `1.66.1`, Chromium `161.0.8219.4`;
pinned inputs `%TEMP%\tolkira-0.8.0-host-row1`..`row5` reused read-only and
hash/byte-verified; 105 stored 0.10.0 files hash-verified; host
suites/Maven/Docker not re-invoked. Runtime outputs are identical to the
pre-Writer candidate below and stored 0.10.0 baselines: report/static/German/
baseline/email-report HTML, summaries, CI, index and compat outputs
byte-identical; default email +27 B rule-removed-equal (German/`--email-errors`
likewise); 70 metadata-block email composition checks 0 B byte-identical;
manifests same length normalized-equal except required `tool.version` 0.11.0;
history normalized-equal (run ids/timestamps only, same lengths); `--fail-on`
gates, redaction tokens 0, details misuse, slowest, 35 HTML files, API
non-PDF/PDF parity, 42 Chromium checks (16 temp screenshots), PDF
default/Letter/100x150/fractional/narrow/tagged/sandbox/footer/German/shared
`--max-size` warnings all pass with the same sizes/markers/shapes. Packed
tarball delta vs candidate is **only `README.md` and `SECURITY.md` content**
(README 16,980→8,207 B `3b7c55be…`→`c12f7d48…`; SECURITY 29,738→30,197 B
`b44266ec…`→`0fe53dc4…`; compressed tarball 459,199→456,579 B; runtime `dist/*`
entries byte-identical to candidate/working tree). Final evidence root
`%TEMP%\tolkira-0110-host-matrix-final-20270102` removed. Accurate count for
both runs: **860 output files = 158 PDFs + 702 non-PDF files**, of which 700
were scanned product text files (530 HTML, 100 JSON, 35 MD, 35 TXT) and 2 were
compat harness `result.json` files (excluded from the product leak scan; the
earlier "700 text, 158 PDFs" wording omitted those 2 harness JSONs); 0
forbidden path leaks, 0 `.tmp` leftovers, all result JSONs 0 failures.
Detailed final-tarball section appended in
[`release-host-matrix.md`](../openspec/changes/archive/2027-01-02-email-default-wrap/release-host-matrix.md).

**`0.11.0` pre-Writer candidate host-matrix validation (2027-01-02, HEAD
`765abc2`; local pack `tolkira-0.11.0.tgz` 459,199 B, 106 entries, 0 `.map`,
SHA-256
`7d5dbf6494c891ad61b4470e09092e3f8885e234b2115b7534aff4d67a0c7be6`, shasum
`6e7319153e0f63defa34c25fcdc6ab7e225ea0b4`, `package.json` `0.11.0`;
superseded for the final tarball by the final confirmation above and kept as
history).** All
five required host rows (seven input variants: row 1 Seed-Test story JSON +
group-mode, row 2 legacy JSON + Messages, row 3 Playwright JSON, row 4 Surefire
directory, row 5 Cucumber-JVM JSON) plus the Seed-Test CJS/ESM compat shim
passed on the offline clean-installed packed CLI and API (isolated sandbox,
`npm install <tarball> --ignore-scripts --no-audit --no-fund --offline`,
17 packages, no repo link; optional `playwright-core@1.66.1` added offline only
after non-PDF rows; `--version` 7 B `0.11.0\n` SHA-256 `795d6bc7…`; `--help`
4,168 B SHA-256 `8fb22b03…`; bare usage 4,168 B same hash, exit 2; existing
`--help` and bare usage bytes unchanged from release prep; `--capabilities`
1,464 B SHA-256 `6efc95e8…`, version 0.11.0, schema 1, summary schema 2, locales
`en`/`de`, same as 0.10.0 except version literal; `--capabilities --max-size 5`
and `--capabilities --pdf-footer x` exit 2). Environment: Windows 11 Pro
`10.0.26300` x64 (`win32`), Node `v26.15.1`, npm `12.2.3`,
Playwright/`playwright-core` `1.66.1`, Chromium `161.0.8219.4`. Host suites,
Maven, Docker and producer Java hosts were not re-invoked: pinned 0.8.0 host
captures under `%TEMP%\tolkira-0.8.0-host-row1`..`row5` were reused read-only
and hash/byte-verified before and after every phase; 105 stored 0.10.0
reference files in `%TEMP%\tolkira-0100-host-matrix-20261231\out-final` were
verified against `results-final.json` (0 mismatches) and the installed 0.10.0
package supplied the live reference; landed 0.11 PDF baselines in
`%TEMP%\tolkira-0110-pdf-paper-hosts` and 0.10.0 `pdf-final` were reused
read-only. Evidence root `%TEMP%\tolkira-0110-host-matrix-20270102` (scripts,
sandbox, outputs, 158 PDFs, screenshots and result JSON; 860 files total = 158
PDFs + 702 non-PDF, 700 product text scanned + 2 compat harness `result.json`;
not committed) was removed after recording.

All five rows passed (`ROW 1 OK` through `ROW 5 OK`); every compared default/
static/German/baseline/email-report HTML, plain/details/baseline/German/email/
history/slowest/gate/redacted summary, CI Markdown, baseline CI, index
Markdown and compat output is byte-identical to the stored 0.10.0 baseline.
Intentional deltas only: metadata-free default emails are exactly **+27 B**
(one `h2{overflow-wrap:anywhere}\n` line immediately before `</style>`;
removing it equals 0.10.0 byte-for-byte; row 1 story 4,935→4,962 B, group
4,934→4,961 B, row 2 both 4,969→4,996 B, row 3 4,705→4,732 B, row 4
4,703→4,730 B, row 5 4,482→4,509 B; German defaults and row 2 `--email-errors`
raw/redacted likewise +27 B rule-removed-equal); metadata-block emails (3-key
and 6-key, en/de/errors on all seven variants vs installed 0.10.0 CLI) are
**0 B byte-identical** with the same rule; metadata-off/empty emails equal the
new default; manifests have the same byte length and are normalized-equal,
raw hashes differing only by the required `tool.version` `0.10.0`→`0.11.0`;
two-run history reports/sidecars differ only in run ids/timestamps
(normalized-equal, same byte lengths) while `history-1.html` and all history
summaries are exact. Row counts match the pins; `--fail-on failed` exits 3 on
rows 1–2 and 0 on rows 3–5 with `triggered` true/false and the trigger message
on stderr only for exit 3; `--redact-paths` keeps summary shape and reduces
default producer-payload path tokens (row 2 report 2, JSON/CI/index 1 each;
row 4 report 28; rows 1/3/5 0) to 0; row 2 `--details` misuse exits 2 without
output and `--details --manifest` exits 0; compat CJS/ESM byte-identical and
equal to stored 0.10.0 (story 100,795 B `ae0bdac2…`, group 119,380 B
`c8a0aeeb991408f6…`, sidecar 21,579 B `f2dcd170…`; JSON-deep-equal old reporter
21,580 B apart from one trailing LF; rerun stable; exposed warnings unchanged;
zero stderr). All 35 HTML files pass one `<main>`, matching CSP hashes/
directives, static 0 scripts/all details open, no external resources or
screenshots missing for rows 1–2; 42 Chromium browser checks (7 variants ×
1440x900 / 390x844 / 320x700@200% text, static, baseline filters, German,
compat, print, slowest; 16 screenshots temp-only) pass with 0 errors/requests/
overflow; installed API `summarizeReport`/`renderEmail`/metadata parity passes;
860 output files = 158 PDFs + 700 scanned product text files + 2 compat harness
`result.json` files (702 non-PDF), with 0 forbidden path leaks and 0 `.tmp`
leftovers.

PDF (all seven variants): default A4 shape/pages/images/MediaBox
595.91998x842.88 pt/12 mm insets/normalized text/byte length match stored 0.11
baselines for the six recorded variants (124,538 / 117,264 / 118,027 / 286,131
/ 363,256 / 148,942 B; 5/4/4/45/63/10 pages; images 2/1/1/0/0/0) and row 1
group matches 0.10.0 `pdf-final` shape/pages/insets/images plus masked text
parity (135,111 B, 6 pages, 2 images); explicit A4 matches default; Letter
612x792 pt matches baseline (row 4 Letter whole-text `0ms` difference is
pre-existing in stored A4/Letter baselines; candidate matches stored Letter);
tagged A4 keeps pages/MediaBox/insets/images/normalized whole/per-page text
and adds markers on every variant (sizes: row1 story 124,538→167,568 B +34.6%
markers 2/2/1/5/3/353, group 135,111→189,401 B +40.2%, row2 legacy
117,264→148,236 B +26.4%, Messages 118,027→151,218 B +28.1%, row3
286,131→689,000 B +140.8%, row4 363,256→640,301 B +76.3%, row5
148,942→249,748 B +67.7%; default has zero markers); 100x150 untagged/tagged
pair matches stored baseline pages/bytes/text (133,513→176,185 B 12p/2i;
125,470→155,904 B; 125,139→157,835 B; 405,812→819,192 B; 547,676→844,771 B;
167,451→270,386 B; row1 group 140,806→193,682 B 15p); fractional
100.5x150.25 (285.12x426 pt) matches baselines; narrow 30x150 row2 pair
131,634→164,214 B, 40p/1i, 85.919998x426 pt, markers only tagged; Windows
`--pdf-sandbox` and `--pdf-sandbox --pdf-tagged` match default/tagged shape and
byte lengths; footer alone/composed A4/Letter/100x150/tagged/German/narrow
verify exact per-page text suffix (control + header `Host <PDF>` + footer
`Confidential Host <PDF>` + unbroken `N/M`), no double escaping, no browser
footer or path leaks; row 1 long (188-cp) and wide (113-cp) banners extract
completely once per page on A4/Letter. Shared `--max-size 0.001` with PDF
emits exactly two stderr lines (report HTML first, then PDF) with exit 0,
unchanged stdout/report/PDF shape and byte length; `--max-size 1` silent;
no-`--pdf` emits only the report warning; PDF-only thresholds 0.1 (rows
1 story/2 both/5), 0.12 (row 1 group) and 0.3 (row 4) emit PDF-only warning
(row 3 skipped: HTML > PDF); German forced warning keeps the English copy and
German bytes. API `renderPdf` paper 100x150 matches CLI shape/text/byte length
on all seven; row 1 API options default/footer/tagged/sandbox/combined pass
(combined footer+header+page numbers+tagged+sandbox+paper 197,132 B, 12p,
markers present). **Limitations:** host suites/Maven/Docker not re-run (pinned
native captures reused, hash-verified); browser/PDF Chromium-only on Windows;
row 3 input has no retries; fresh installs resolved identical newer patch
transitives (markdown-it 15.3.0, linkify-it 6.1.3, argparse 3.0.5; lockfile
pins older patch versions); approved producer-payload path exception remains
(redaction removes all); PDF/API SHA-256 is not byte-deterministic across
Chromium launches (shape/pages/MediaBox/insets/byte length/text compared, byte
lengths matched); footer mm text x-geometry was not re-measured (landed footer
re-check remains the geometry reference; exact per-page text additions and
12 mm insets were checked); row 1 group German PDF contains 3 image XObjects
vs 2 English (Chromium print layout; report HTML is byte-identical to stored
0.10.0 German report); Docker container-install smoke from 0.10.0 was not
repeated. Full per-row details, exact commands, hashes, marker counts and
limitations: [`release-host-matrix.md`](../openspec/changes/archive/2027-01-02-email-default-wrap/release-host-matrix.md).

## 0.11.1 release host matrix (2027-01-02, final candidate tarball HEAD `21c6174`)

**PASSED** on the final candidate packed `tolkira-0.11.1.tgz` built from clean
HEAD `21c6174` (`21c6174f31ee55badb2f4f527a50302be1d39a5b`, `main` =
`origin/main`) — **458,098 B**, **108 entries**, **0 `.map`**, SHA-256
`ab1794f9daeb7d291b45bb32c56886331f22624a7b4a63bf66415f2428f14260`, shasum
`071726ec866191bd5a770544a83825349d171bef`, `package.json` `0.11.1`. Offline
isolated sandbox install (`npm install <tarball> --ignore-scripts --no-audit
--no-fund --offline`, 17 packages, no repo link; `--version` 7 B `0.11.1\n`
`fe8b2341…`; `--help` 4,168 B `8fb22b03…`; bare usage exit 2 same 4,168 B
stderr; `--capabilities` 1,464 B `371eeb78…`, 0.11.1 schema 1 summary schema 2
en/de, version-swap reproduces 0.11.0 `6efc95e8…`; caps+options exit 2).
Environment: Windows 11 Pro `10.0.26300` x64, Node `v26.15.1`, npm `12.2.3`,
Playwright/`playwright-core` `1.66.1`, Chromium `161.0.8219.4`. Host pins:
Seed-Test AI branch `ce2cad8`, `@cucumber/cucumber@13.3.0`, movies-app
`5d2cdf0`, PetClinic `500158f`, cucumber-jvm-examples `f71480f`; pinned native
inputs reused read-only and hash/byte-verified before and after (row 1 story
9,782 B `6bf46802…`; group 8,956 + 9,033 B `fb673660…` + `91554b1e…`; row 2
3,302 B `6a76cacc…` / 9,974 B `765ba504…`; row 3 234,816 B `03ecec3b…`; row 4
18 XML = 938,743 B / 36 files = 945,561 B byte-identical to pinned snapshot;
row 5 14,774 B `186394cc…`, baseline-source summary 11,167 B `b57cd001…`).
The 105 stored 0.10.0 candidate reference files were hash-verified (0
mismatches); host suites/Maven/Docker were not re-invoked, as in the 0.11.0
matrix.

All five required rows (seven variants) plus the Seed-Test CJS/ESM compat shim
passed: every default/static/German/baseline/email-report HTML, plain/details/
baseline/German/email/history/slowest/gate/redacted summary, CI Markdown,
baseline CI, index Markdown and compat output is byte-identical to stored 0.10.0
baselines and recorded 0.11.0 expectations (default reports 100,212 / 118,911
/ 82,035 / 82,311 / 292,547 / 287,648 / 104,762 B; plain summaries 3,497 /
4,446 / 2,191 / 2,191 / 73,582 / 44,080 / 11,166 B). Manifests have the same
byte length and are normalized-equal except required `tool.version` `0.11.1`
(only version strings in generated outputs; no stale `0.10.0`/`0.11.0` literal
in reports/summaries/CI/index/email). Default email matches the recorded 0.11.0
values (4,962 / 4,961 / 4,996 / 4,996 / 4,732 / 4,730 / 4,509 B exact SHA;
+27 B wrap rule over 0.10.0, rule-removed bytes equal 0.10.0). History and
history.json are normalized-equal (run ids/timestamps only, same byte lengths).
`--fail-on failed` exits 3 on rows 1–2 (both variants) and 0 on rows 3–5;
`--redact-paths` keeps summary shape and reduces default producer-payload path
tokens (row 2 report 2 / JSON, CI, index 1 each; row 4 report 28; others 0) to
0; row 2 `--details` misuse exits 2 without output and `--details --manifest`
exits 0; `--slowest 3` adds 2–3 rows with plain JSON unchanged. Compat CJS/ESM
are byte-identical and equal to stored 0.10.0 (story 100,795 B `ae0bdac2…`,
group 119,380 B `c8a0aeeb…`, sidecar 21,579 B `f2dcd170…`, deep-equal old
reporter 21,580 B apart from one trailing LF; rerun stable; three expected
ignored-option warnings; zero stderr). 70 HTML form checks pass one `<main>`,
CSP/hash integrity, static 0 scripts/all details open, offline/self-contained
markup and 0 temp/repo path leaks. Installed API `summarizeReport` equals the
CLI plain summary on all seven and `renderEmail` equals the CLI default email.
Chromium browser smoke passed with 0 failures: 17 full-page screenshots
temp-only, 0 console/page errors, 0 non-local requests, expected row counts and
static 0 scripts at 1440x900 / 390x844, search no-match/restore and first-match,
baseline `all`/`new-failure`/`fixed`/`changed` counts matching summaries,
inline images loaded on rows 1–2, German row 1 and compat story/group. Row 4
zero-test `PostgresIntegrationTests` renders no feature. **Limitations:**
host suites/Maven/Docker not re-run (pinned captures reused, hash-verified);
browser Chromium-only on Windows; row 3 input has no retries; no PDF or
email-metadata composition rows were re-run because 0.11.1 touches neither PDF
nor email; approved producer-payload path exception remains (redaction removes
all). Evidence root `%TEMP%\tolkira-0111-host-matrix-20270102` removed. Full
per-row details and commands:
[`release-host-matrix.md`](../openspec/changes/archive/2027-01-02-feature-layout-planner/release-host-matrix.md).

