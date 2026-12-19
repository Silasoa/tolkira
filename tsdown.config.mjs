import { readFileSync } from 'node:fs';

const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
);
const optionalPeers = Object.entries(pkg.peerDependenciesMeta ?? {})
  .filter(([, meta]) => meta.optional === true)
  .map(([name]) => name);
const runtimeExternals = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...optionalPeers,
];

const shared = {
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  root: 'src',
  fixedExtension: false,
  minify: false,
  clean: false,
  dts: false,
  exports: false,
  publint: false,
  attw: false,
  unused: false,
  deps: { neverBundle: runtimeExternals },
};

// Keep relative compat specifiers literal instead of letting Rolldown
// re-relativize them against the output layout.
function literalExternal(specifier) {
  return {
    name: 'tolkira-literal-external',
    resolveId(source) {
      if (source === specifier) return { id: source, external: true };
      return null;
    },
  };
}

export default [
  {
    ...shared,
    entry: { index: 'src/index.ts' },
    format: ['esm'],
    sourcemap: true,
  },
  {
    ...shared,
    entry: { cli: 'src/cli.ts' },
    format: ['esm'],
    sourcemap: true,
    banner: { js: '#!/usr/bin/env node' },
  },
  {
    ...shared,
    entry: {
      'compat/cucumber-html-reporter': 'src/compat/cucumber-html-reporter.ts',
    },
    format: ['esm'],
    sourcemap: true,
    plugins: [literalExternal('../index.js')],
  },
  {
    ...shared,
    entry: {
      'compat/cucumber-html-reporter': 'src/compat/cucumber-html-reporter.cts',
    },
    format: ['cjs'],
    sourcemap: false,
    plugins: [literalExternal('./cucumber-html-reporter.js')],
    // Rolldown logs COMMONJS_VARIABLE_IN_ESM for the .cts export = wrapper.
    suppressWarnings: [/COMMONJS_VARIABLE_IN_ESM/],
  },
];
