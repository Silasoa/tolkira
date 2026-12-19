# B-056 large-report performance — 2026-12-18 benchmark and buffered chunks

Date: 2026-12-19. Status: implementation and reference-host evidence; round-1
findings applied in `c40431e`; round-2 verdicts SCR/CR/STR/SEC/PCA PASS, DAR
doc path fix applied; archive pending. Harness:
[`scripts/bench-compare.mjs`](../../scripts/bench-compare.mjs) (contract helpers
in `scripts/bench-compare-contract.mjs`) with the Tolkira-only
`npm run bench:report` wrapper and fast contract tests in
`test/bench-compare.test.ts`. No version bump, tag, stage or publish.

The 2026-11-24 note ([`performance-2026-11.md`](performance-2026-11.md))
measured Tolkira 0.6.0 on a prior host state and is historical context only;
it is not the baseline or target source for this change.

## Host identity, protocol and pins

Reference-host capture and post-change run used the same Windows/PowerShell
identity tuple and protocol:

| Field | Value |
| --- | --- |
| `software.cpu` | AMD Ryzen 5 5600 6-Core Processor |
| `software.cores` | 12 |
| `software.totalMemoryBytes` | 17,099,071,488 (15.92 GiB) |
| `software.os` | Windows 11 Pro 10.0.26300 |
| `software.platform` | win32 x64 |
| `software.node` | v26.15.1 |
| `software.npm` | 10.8.2 |
| `software.playwright` | 1.65.1 |
| `software.playwrightCore` | 1.65.1 |
| `software.chromium` | 159.0.8154.6 |
| `software.tolkira` | 0.7.1 |
| Protocol baseline build commit | `d7e3f1164ef9121c7f036b42b39ad5c0c1e846ea` (0.7.1 product tree, 22:17:19Z) |
| Pre-change re-capture commit | `eee6e6d703e25853cb90056d8395abe80b192bd3` (same 0.7.1 product tree, 23:29Z) |
| Post-change benchmark commit | `1aac2c9fde5ca7834c25e32bb48cfcb771ea048f` |
| Review-fix commit | `c40431ebb10bc71d251c18ee61beaa388fe101f0` (byte-identical output) |
| Selected tools | `tolkira-messages`, `tolkira-legacy` |

One warmup + five measured runs (`--runs=5 --warmup=1`), local `127.0.0.1`
server with `Cache-Control: no-store`, fresh incognito browser context per
load, viewport 1440x900, `--enable-precise-memory-info`, non-local requests
aborted and counted (all runs: `externalRequests === 0`). Generation wall time
is process start to exit through the PowerShell `PeakWorkingSet64` wrapper;
peak RSS is `PeakWorkingSet64` in bytes/MiB (`2^20`). Report SHA-256 is over
the final report file bytes. The Messages fixture `meta` embeds the host
Node/OS fields, so Messages fixture and report hashes are host-qualified;
legacy fixture hashes are host-independent.

Two pre-change captures of the same 0.7.1 product tree were recorded on this
same host identity and protocol:

- **Protocol baseline (commit `d7e3f11`, 2026-12-18 22:17:19Z, original
  protocol harness):** `bench.json` with confirmation run `confirm.json`; the
  approved `design.md` §6 targets were derived from this capture and remain
  the binding absolute ceilings.
- **Re-capture baseline (commit `eee6e6d`, 2026-12-18 23:29Z, fixed B-056
  harness committed in `1aac2c9`):** adds Tolkira-only selection before setup,
  host-qualified fixture/report hashes and baseline validation; this JSON was
  passed as `--baseline` for the post-change run and is the pre-change table
  below. Local workdir results live at
  `<temp>/opencode/tolkira-bench/results` (not committed).

The two captures observed different host medians while recording identical
fixture/report SHA-256 values: 5,000 Messages generation 850.5 -> 605.0 ms,
peak RSS 305.8 -> 307.1 MiB, browser load 1,582.9 -> 1,606.4 ms; 5,000 legacy
generation 1,156.0 -> 594.0 ms, RSS 309.0 -> 308.2 MiB, load 1,621.2 ->
1,608.9 ms; 10,000 Messages generation 1,008.5 -> 1,038.1 ms, RSS 447.5 ->
452.6 MiB, load 4,709.0 -> 4,659.2 ms; 10,000 legacy generation 1,033.9 ->
1,077.6 ms, RSS 493.4 -> 494.5 MiB, load 4,587.8 -> 4,630.9 ms. The targets
stay the approved absolute ceilings derived from the protocol baseline; the post
run was evaluated with the re-capture baseline JSON against those ceilings and
is below every target. The current review-fix tree `c40431e` keeps report bytes
identical and is within the 2 % bundle stop.

Commands:

```bash
npm run build
node scripts/bench-compare.mjs \
  --sizes=5000,10000 --runs=5 --warmup=1 \
  --only=tolkira-messages,tolkira-legacy \
  --workdir=<temp>/opencode/tolkira-bench \
  --out=<temp>/opencode/tolkira-bench/results/baseline.json
node scripts/bench-compare.mjs \
  --sizes=5000,10000 --runs=5 --warmup=1 \
  --only=tolkira-messages,tolkira-legacy \
  --workdir=<temp>/opencode/tolkira-bench \
  --baseline=<temp>/opencode/tolkira-bench/results/baseline.json \
  --out=<temp>/opencode/tolkira-bench/results/post.json
```

`npm run bench:report` is the same Tolkira-only 5,000/10,000 invocation with
`--workdir`/`--out` supplied by the caller. The harness rejects non-Windows or
non-PowerShell hosts before setup, resolves selection before competitor setup
(no competitor install, runner writes or package reads for Tolkira-only),
creates the `--out` parent recursively, records built version/commit/selected
tools/lockfile-resolved Playwright and `playwright-core` pins/exact Chromium
version/fixture counts/host-qualified hashes/per-run report SHA-256, rejects
`--skip-browser` in target-evaluation mode, requires browser metrics with five
samples and `externalRequests === 0`, and exits 0/1/2 for pass/fail/usage.

## Fixtures

Deterministic generator in `scripts/bench-compare-contract.mjs` (imported by
`scripts/bench-compare.mjs`); fixtures stay in the temp workdir and are never
committed.

| Scenarios | Input | Features | Scenarios | Steps | Attachments | Fixture bytes | Fixture SHA-256 |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |
| 5,000 | Tolkira Messages | 500 | 5,000 | 15,000 | 200 | 15,949,955 | `f619e84abd65f207da8b5b032236554b6ca65e4653dc6e9b5e144e1d5c9a0798` |
| 5,000 | Tolkira legacy | 500 | 5,000 | 15,000 | 200 | 7,396,585 | `056a8f816dc9be0663ef02b1c20a7386d61f1c2e5df857ed6975dbefbca7802e` |
| 10,000 | Tolkira Messages | 1,000 | 10,000 | 30,000 | 400 | 31,954,428 | `fd98e1774026e68323e05bdaa41efd98544c7e87e0c451b6abe2f174e64b5a4a` |
| 10,000 | Tolkira legacy | 1,000 | 10,000 | 30,000 | 400 | 14,800,019 | `026c4a73dfacded77f5b3df569c44a9a3f6a7879afd4eeb5472f82f4feb3dcf2` |

## Pre-change re-capture baseline (single-string renderer)

Median (min–max where shown) over five measured runs; DCL, DOM nodes and JS
heap report medians, report SHA-256 is over final report file bytes, external
requests 0 in every run, and all five samples per metric are retained in the
local results JSON.

| Scenarios | Input | Generation ms | Peak RSS MiB | Report bytes | Report SHA-256 | Load ms | FCP ms | DCL ms | DOM nodes | JS heap MB |
| ---: | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 5,000 | Messages | 605.0 (576.5–624.4) | 307.1 (295.1–308.2) | 10,825,253 | `0f7e1b63df54d7576a96783f5c99efc63205896ce3a61ceb17f53cb48788fe72` | 1,606.4 (1,556.6–1,614.0) | 196 (192–204) | 1,603.3 | 241,838 | 1.6 |
| 5,000 | legacy | 594.0 (590.7–638.0) | 308.2 (275.5–309.4) | 10,800,062 | `ed8ac58580b52c4d7b2ccde1f7a8c140c604a4e34a8c248ed3ff438578b3355e` | 1,608.9 (1,561.5–1,804.0) | 184 (108–220) | 1,606.0 | 236,869 | 1.6 |
| 10,000 | Messages | 1,038.1 (1,030.0–1,155.6) | 452.6 (438.2–454.2) | 21,566,892 | `d74eccb2e0f5cc57ed3e86ca3082a74cdf7060f2f14b44a2910ca91b01ca731f` | 4,659.2 (4,615.2–4,769.7) | 236 (204–248) | 4,652.6 | 482,988 | 1.7 |
| 10,000 | legacy | 1,077.6 (1,029.4–1,245.7) | 494.5 (493.9–495.1) | 21,515,709 | `8d4044dc841e2399607569ab9db7112fdc09bae57061f90cb902fa5830457890` | 4,630.9 (4,615.5–4,664.9) | 240 (188–252) | 4,625.3 | 473,019 | 1.6 |

## Profile before choosing the writer

Phase profile on the 10,000-scenario Messages render (temporary probe over the
same loaded run and producers; representative single run; phase times in ms)
and 5,000-scenario Messages for scale:

| Phase | 5,000 Messages | 10,000 Messages |
| --- | ---: | ---: |
| Resolve inputs | ~2 | ~2 |
| Load/parse inputs | 178.4 | 297.1 |
| Index/summary (`buildLoadedRun`) | 59.2 | 115.2 |
| Build report model | 70.3 | 123.5 |
| View rendering (report + analysis chunks) | 127.8 | 236.3 |
| CSP/size post-processing (UTF-8 sum + fixed point) | 4.6 | 8.7 |
| Atomic chunk write | 24.3 | 54.3 |
| Probe total (excludes Node startup/shell head) | 466.7 | 837.1 |
| Probe peak RSS MiB | 214.0 | 316.3 |

Dominant retained objects are the parsed input envelopes and the sanitized
index/summary, the report model (scenario rows/detail strings), and the HTML
chunk buffer. RSS after load/index/model at 10,000 Messages was about
231/267 MiB (probe); the retained chunk buffer equals the final report bytes
(21,566,892 B at 10,000 Messages; 10,825,253 B at 5,000 Messages) and is one
in-memory array, explicitly **not** constant-memory streaming. The baseline
single-string renderer additionally held the full report view, full analysis
view, `body`, full `html` and `applyReportSize` replacement copies at peak.

The first chunk-writer benchmark kept 10,000 Messages peak RSS at 345.4 MiB
(362,131,456 B), missing the 336 MiB binding ceiling by ~9.4 MiB. Per the U3
stop rule that run did not ship and the lead authorised the rework before
adoption. Profiling then showed the extra peak came from V8 flattening the
report's 1,000 cons-string feature chunks during the UTF-8 `Buffer.byteLength`
sum (307.5 -> 342.0 MiB probe peak). Flattening each feature chunk at creation
with a lone-surrogate-preserving UTF-16 code-unit round-trip removed the
duplicate cons/flat peak; the post-change run below passes every binding target
byte-identically. No partial writer shipped, and no target, measurement or test
was weakened. If the chunk writer had still missed after that profile fix, the
single-string renderer would have stayed.

## Post-change benchmark (buffered chunk renderer)

Same host, protocol and options. All five report runs at each size/input hash
identically; report bytes and SHA-256 equal the baseline. Median (min–max where
shown) over five measured runs; DCL, DOM nodes and JS heap report medians, and
all five samples per metric are retained in the local results JSON.

| Scenarios | Input | Generation ms | Peak RSS MiB | Report bytes | Report SHA-256 | Load ms | FCP ms | DCL ms | DOM nodes | JS heap MB |
| ---: | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 5,000 | Messages | 571.9 (557.1–582.3) | 213.0 (210.2–215.1) | 10,825,253 | `0f7e1b63df54d7576a96783f5c99efc63205896ce3a61ceb17f53cb48788fe72` | 1,546.5 (1,533.1–1,558.5) | 192 (176–192) | 1,543.7 | 241,838 | 1.6 |
| 5,000 | legacy | 552.7 (526.0–565.0) | 217.6 (216.2–218.0) | 10,800,062 | `ed8ac58580b52c4d7b2ccde1f7a8c140c604a4e34a8c248ed3ff438578b3355e` | 1,538.6 (1,510.6–1,594.3) | 208 (180–236) | 1,536.2 | 236,869 | 1.6 |
| 10,000 | Messages | 943.1 (932.9–960.9) | 312.3 (310.8–317.3) | 21,566,892 | `d74eccb2e0f5cc57ed3e86ca3082a74cdf7060f2f14b44a2910ca91b01ca731f` | 4,461.9 (4,433.0–4,546.0) | 236 (228–248) | 4,456.5 | 482,988 | 1.7 |
| 10,000 | legacy | 921.8 (905.7–927.9) | 310.1 (309.8–310.9) | 21,515,709 | `8d4044dc841e2399607569ab9db7112fdc09bae57061f90cb902fa5830457890` | 4,468.9 (4,378.5–4,532.0) | 236 (184–252) | 4,463.4 | 473,019 | 1.6 |

Peak RSS samples (bytes): 5,000 Messages `220389376, 220524544, 223358976,
223899648, 225599488`; 5,000 legacy `228188160, 226746368, 226918400,
228544512, 228577280`; 10,000 Messages `325992448, 331014144, 332681216,
325947392, 327512064`; 10,000 legacy `326041600, 325214208, 324849664,
325677056, 324947968`. Wall and browser-load samples are retained in the
local results JSON; every browser run had `externalRequests === 0`.

### Target evaluation (`--baseline`, embedded reference table)

| Size / input | Metric | Binding target | Observed | Result |
| --- | --- | ---: | ---: | --- |
| 5,000 Messages | Peak RSS | ≤ 230 MiB | 213.0 MiB | PASS |
| 5,000 Messages | Generation wall | ≤ 1,171 ms | 571.9 ms | PASS |
| 5,000 Messages | Browser load | ≤ 1,742 ms | 1,546.5 ms | PASS |
| 5,000 Messages | Report SHA-256 | `0f7e1b63…88fe72` | identical | PASS |
| 5,000 legacy | Peak RSS | ≤ 340 MiB | 217.6 MiB | PASS |
| 5,000 legacy | Generation wall | ≤ 1,668 ms | 552.7 ms | PASS |
| 5,000 legacy | Browser load | ≤ 1,784 ms | 1,538.6 ms | PASS |
| 5,000 legacy | Report SHA-256 | `ed8ac585…b3355e` | identical | PASS |
| 10,000 Messages | Peak RSS | ≤ 336 MiB | 312.3 MiB | PASS |
| 10,000 Messages | Generation wall | ≤ 1,463 ms | 943.1 ms | PASS |
| 10,000 Messages | Browser load | ≤ 5,180 ms | 4,461.9 ms | PASS |
| 10,000 Messages | Report SHA-256 | `d74eccb2…ca731f` | identical | PASS |
| 10,000 legacy | Peak RSS | ≤ 543 MiB | 310.1 MiB | PASS |
| 10,000 legacy | Generation wall | ≤ 1,164 ms | 921.8 ms | PASS |
| 10,000 legacy | Browser load | ≤ 5,093 ms | 4,468.9 ms | PASS |
| 10,000 legacy | Report SHA-256 | `8d4044dc…0457890` | identical | PASS |

Fixture SHA-256 values, browser metrics (five samples), and
`externalRequests === 0` checks also all passed; harness exit code 0 with
`Target evaluation: PASS`.

## Byte identity, surfaces and bundle sizes

- All hashes in `test/render-characterization.test.ts` (including the summary
  minus-example and two-run Trends hashes) and both render goldens stay
  unchanged; the buffered chunk sequence joins to `renderReport`,
  `generateReport().html`, `CucumberHtmlStream` and CLI report bytes for
  default, static, German locale, baseline, history/Trends, attachments, empty
  and pairwise `static+locale`, `baseline+history`, `static+attachments`.
- Summary JSON, CI, email, history, manifest, `--capabilities` (1,318 B),
  `--help` (2,142 B), `--version` and `dist/index.d.ts` remain byte-identical;
  runtime/peer dependencies and the public export list are unchanged.
- One new internal module: `src/render/chunks.ts` (buffered chunk assembly
  inside the render layer); its declaration `dist/render/chunks.d.ts` (580 B)
  is in the packed file set (100 entries). No new CLI flag, public export,
  schema, catalog key, CSS, markup or report feature.
- Bundle sizes on the review-fix tree `c40431e` against the pre-change build
  (B-088: diagnose range leaves, hard stop above 2 %):

| Bundle | Pre-change | Post-change | Delta | Result |
| --- | ---: | ---: | ---: | --- |
| `dist/index.js` | 381,193 B | 383,360 B | +2,167 B (+0.568 %) | PASS |
| `dist/cli.js` | 432,586 B | 437,266 B | +4,680 B (+1.082 %) | PASS |
| `dist/compat/cucumber-html-reporter.js` | 18,763 B | 18,790 B | +27 B (+0.144 %) | PASS |

The added code is the renderer chunk producers/runner (library and CLI) and
the chunk writer (CLI); the compat bundle imports the ESM index externally
and grew only from the shared format/render constants, not writer code. The
review-fix pass moved chunk assembly into `src/render`, hardened short/zero
progress writes and shared the size fixed point without changing report bytes.

## Gate and remaining trade-off

`npm run check` (typecheck, lint, knip, format, build, coverage floor and 123
unit files / 2,482 passed / 47 skipped), `npm run hygiene`,
`npm run package:check` (100 tarball entries) and the last browser gate run
`npm run test:e2e` (Chromium, Firefox, WebKit across the gate viewports plus
320 px at 200 % text zoom: 518 passed, 10 skipped) are green; the round-2
follow-up touched scripts/docs/tests only, so browser e2e was not rerun. The 45
Red tests are green with the 77 regression pins; the blind round-1 findings
were applied in `c40431e`, and round-2 verdicts are SCR/CR/STR/SEC/PCA PASS
with the DAR doc path fix applied.

The browser-load target is a no-regression ceiling because report HTML bytes
stay identical; server-rendered DOM parse/layout cost is unchanged (still
slower to complete load than the official formatter's historical 2026-11
measurement, while painting FCP early and using almost no JS heap). An actual
load improvement needs a separate report-byte change decision (U2 extension).
The chunk writer retains one buffered copy of the report bytes and is not
streaming; parsed input/model memory remains dominant, so a lower memory
target would need an approved input/model-lifetime change rather than a
partial writer.
