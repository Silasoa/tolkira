// Deterministic physical-line size ratchet for tracked src/ and test/ files.
// Pure helpers so tests and check-hygiene.mjs share the same rules.

export const LINE_LIMITS = {
  src: { soft: 600, hard: 900 },
  unit: { soft: 800, hard: 1200 },
  e2e: { soft: 600, hard: 1000 },
  helper: { soft: 400, hard: 600 },
};

const GENERATED_SOURCES = new Set([
  'src/render/client-bundle.ts',
  'src/i18n/catalogs.ts',
  'src/render/styles.ts',
]);

const ROOT_KINDS = ['src', 'test'];

export function countLines(text) {
  if (text.length === 0) return 0;
  return text.split(/\r?\n/).length - (text.endsWith('\n') ? 1 : 0);
}

// Total first-match classification; null means out of scope.
function classify(path) {
  if (path.startsWith('test/fixtures/') || GENERATED_SOURCES.has(path)) {
    return 'exempt';
  }
  if (path.startsWith('src/i18n/locales/') && path.endsWith('.json')) {
    return 'exempt';
  }
  if (path === 'package-lock.json') return 'exempt';
  if (path.startsWith('src/')) {
    return /\.(?:ts|cts)$/.test(path) ? 'src' : null;
  }
  if (!path.startsWith('test/') || !path.endsWith('.ts')) return null;
  if (path.endsWith('.test.ts')) return 'unit';
  if (path.startsWith('test/e2e/') && path.endsWith('.spec.ts')) return 'e2e';
  return 'helper';
}

function byCodeUnit(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function validateRootList(kind, list, findings) {
  const seen = new Set();
  let previous;
  for (const entry of list) {
    if (typeof entry !== 'string') {
      findings.push(`rootEntries.${kind} entries must be strings`);
      continue;
    }
    if (seen.has(entry)) {
      findings.push(`rootEntries.${kind} has duplicate entry: ${entry}`);
    }
    if (previous !== undefined && byCodeUnit(entry, previous) < 0) {
      findings.push(
        `rootEntries.${kind} is not sorted lexicographically: ${entry} follows ${previous}`,
      );
    }
    seen.add(entry);
    previous = entry;
  }
}

export function evaluateSizeRatchet({ files, readFile, allowlist }) {
  const findings = [];
  const advisories = [];
  const tracked = new Set(files);
  const rootEntries = {
    src: Array.isArray(allowlist?.rootEntries?.src)
      ? allowlist.rootEntries.src
      : [],
    test: Array.isArray(allowlist?.rootEntries?.test)
      ? allowlist.rootEntries.test
      : [],
  };
  const overLimit = Array.isArray(allowlist?.overLimit)
    ? allowlist.overLimit
    : [];

  // 1. Measure every in-scope, non-exempt file once.
  const measured = [];
  const counts = new Map();
  let overSoft = 0;
  for (const path of files) {
    const bucket = classify(path);
    if (bucket === null || bucket === 'exempt') continue;
    const lines = countLines(readFile(path));
    counts.set(path, lines);
    measured.push({ path, bucket, lines });
    if (lines > LINE_LIMITS[bucket].soft) overSoft += 1;
  }

  // 2. Root allowlists: sorted, duplicate-free upper-bound sets of bare names.
  const rootPresent = { src: new Set(), test: new Set() };
  const rootFiles = [];
  for (const path of files) {
    if (/^src\/[^/]+$/.test(path)) {
      const name = path.slice(4);
      rootPresent.src.add(name);
      rootFiles.push({ kind: 'src', name, path });
    } else if (/^test\/[^/]+$/.test(path)) {
      const name = path.slice(5);
      rootPresent.test.add(name);
      rootFiles.push({ kind: 'test', name, path });
    }
  }
  const staleRoot = [];
  for (const kind of ROOT_KINDS) {
    validateRootList(kind, rootEntries[kind], findings);
    const allowed = new Set(rootEntries[kind]);
    for (const name of rootEntries[kind]) {
      if (typeof name === 'string' && !rootPresent[kind].has(name)) {
        staleRoot.push(`${kind}/${name}`);
        advisories.push(
          `stale root entry rootEntries.${kind}: ${name} is not a tracked root file (prune it)`,
        );
      }
    }
    for (const file of rootFiles) {
      if (file.kind === kind && !allowed.has(file.name)) {
        findings.push(
          `${file.path} is not listed in rootEntries.${kind} (root allowlist in scripts/size-ratchet-allowlist.json is closed; move the file into a subfolder)`,
        );
      }
    }
  }

  // 3. overLimit: strict existence, ceiling pins and sorted unique entries.
  const pins = new Map();
  const seenOverLimit = new Set();
  let previousPath;
  for (const entry of overLimit) {
    const entryPath = entry?.path;
    const maxLines = entry?.maxLines;
    if (typeof entryPath === 'string') {
      if (
        previousPath !== undefined &&
        byCodeUnit(entryPath, previousPath) < 0
      ) {
        findings.push(
          `overLimit is not sorted by path: ${entryPath} follows ${previousPath}`,
        );
      }
      previousPath = entryPath;
    }
    if (typeof entryPath !== 'string' || entryPath.length === 0) {
      findings.push('overLimit entry must have a non-empty path');
      continue;
    }
    if (seenOverLimit.has(entryPath)) {
      findings.push(`overLimit has duplicate entry for ${entryPath}`);
      continue;
    }
    seenOverLimit.add(entryPath);
    const bucket = classify(entryPath);
    if (bucket === null || bucket === 'exempt') {
      findings.push(
        `overLimit entry ${entryPath} is out of scope or exempt (remove it)`,
      );
      continue;
    }
    if (!tracked.has(entryPath)) {
      findings.push(
        `overLimit entry ${entryPath} is not a tracked in-scope file (remove it)`,
      );
      continue;
    }
    if (typeof maxLines !== 'number' || !Number.isInteger(maxLines)) {
      findings.push(
        `overLimit entry ${entryPath} must have an integer maxLines (got ${String(maxLines)})`,
      );
      continue;
    }
    const hard = LINE_LIMITS[bucket].hard;
    if (maxLines <= hard) {
      findings.push(
        `overLimit entry ${entryPath} maxLines ${maxLines} must be greater than the ${bucket} hard limit ${hard} (remove or lower it)`,
      );
      continue;
    }
    const lines = counts.get(entryPath) ?? 0;
    if (lines <= hard) {
      findings.push(
        `overLimit entry ${entryPath} is stale: current ${lines} lines is at or below the hard limit ${hard} (remove it)`,
      );
      continue;
    }
    pins.set(entryPath, maxLines);
    if (lines > maxLines) {
      findings.push(
        `${entryPath}: actual ${lines} lines exceeds pinned maxLines ${maxLines}`,
      );
    }
  }

  // 4. Threshold checks with first-match buckets and pin awareness.
  for (const { path, bucket, lines } of measured) {
    const { soft, hard } = LINE_LIMITS[bucket];
    if (lines > soft) {
      advisories.push(
        `${path}: ${lines} lines exceeds soft limit ${soft} (hard ${hard}, ${bucket} bucket)`,
      );
    }
    if (lines > hard && !pins.has(path)) {
      findings.push(
        `${path}: ${lines} lines exceeds hard limit ${hard} (${bucket} bucket; overLimit in scripts/size-ratchet-allowlist.json only shrinks; compact or split instead)`,
      );
    }
  }

  const staleSuffix =
    staleRoot.length > 0 ? `, stale root entries: ${staleRoot.join(', ')}` : '';
  const details = `${measured.length} files checked, ${overLimit.length} allowlisted, ${overSoft} over soft${staleSuffix}`;
  const summary =
    findings.length === 0
      ? `ratchet: ok (${details})`
      : `ratchet: ${findings.length} finding(s) (${details})`;
  return { findings, advisories, summary };
}
