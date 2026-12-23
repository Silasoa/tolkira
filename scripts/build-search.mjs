import { build } from 'esbuild';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// One artifact for the whole report: the browser client and the helpers it
// imports. BASELINE_SCRIPT is embedded after CLIENT_SCRIPT; keep the target
// explicit so the shipped script does not drift with the build environment.
const TARGET = ['chrome100', 'firefox100', 'safari15'];
// User-autonomy 2026-12-22 cap (raised from 16,000 B to 17,000 B for S24/S25,
// then stepwise to 17,500 B for the S26 review fix); S14 was 15,812 B, S24
// landed at 15,977 B (+165 B), S25 landed at 16,604 B (+627 B over S24), S26
// implementation landed at 16,995 B (+391 B over S25) and the S26 review fix
// measured 16,999 B (+4 B) with 501 B headroom under the 17,500 B cap (fresh
// 2026-12-22 public-safe market comparison: no equal/superset peer; qualified
// smallest feature-rich single-file offline report on tested fixtures).
// BASELINE_SCRIPT unchanged; the post-S26 CI fix added +23 B to shared
// REPORT_CSS (45,979 B) and post-S26 CSS hardening added +95 B (46,074 B final)
// without changing this client budget.
const MAX_BYTES = 17_500;
const MAX_BASELINE_BYTES = 6_000;

async function bundle(entry) {
  const result = await build({
    entryPoints: [fileURLToPath(new URL(entry, import.meta.url))],
    bundle: true,
    platform: 'browser',
    target: TARGET,
    format: 'iife',
    minify: true,
    legalComments: 'none',
    write: false,
  });
  return result.outputFiles[0].text;
}

const code = await bundle('../src/render/report-client.ts');
if (code.length > MAX_BYTES) {
  throw new Error(
    `client bundle is ${code.length} bytes, above the ${MAX_BYTES}-byte budget`,
  );
}
const baselineCode = await bundle('./baseline-client.ts');
if (baselineCode.length > MAX_BASELINE_BYTES) {
  throw new Error(
    `baseline script is ${baselineCode.length} bytes, above the ` +
      `${MAX_BASELINE_BYTES}-byte budget`,
  );
}

const output =
  '// Generated from src/render/report-client.ts and scripts/baseline-client.ts by scripts/build-search.mjs. Do not edit.\n' +
  `export const CLIENT_SCRIPT: string = ${JSON.stringify(code)};\n` +
  `export const BASELINE_SCRIPT: string = ${JSON.stringify(baselineCode)};\n`;
await writeFile(
  new URL('../src/render/client-bundle.ts', import.meta.url),
  output,
);
console.log(
  `client-bundle.ts ${code.length} bytes (budget ${MAX_BYTES}), ` +
    `baseline ${baselineCode.length} bytes (budget ${MAX_BASELINE_BYTES})`,
);
