import { build } from 'esbuild';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// One artifact for the whole report: the browser client and the helpers it
// imports. BASELINE_SCRIPT is embedded after CLIENT_SCRIPT; keep the target
// explicit so the shipped script does not drift with the build environment.
const TARGET = ['chrome100', 'firefox100', 'safari15'];
// User-approved 2026-12-22 cap (raised from 16,000 B); HEAD is 15,812 B,
// S24 measured +166 B (15,978 B) and S24+S25 +754 B (16,566 B).
const MAX_BYTES = 17_000;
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
