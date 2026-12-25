// Dependency name-set guard. New package names need explicit maintainer
// approval; version-only updates that keep the name set unchanged pass.

const SECTIONS = [
  'dependencies',
  'peerDependencies',
  'optionalDependencies',
  'devDependencies',
];

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function dependencyNameSets(pkg) {
  const source = isRecord(pkg) ? pkg : {};
  const sets = {};
  for (const section of SECTIONS) {
    sets[section] = isRecord(source[section])
      ? Object.keys(source[section]).sort()
      : [];
  }
  return sets;
}

export function evaluateDependencyNames(pkg, approved) {
  const findings = [];
  if (isRecord(pkg)) {
    for (const section of SECTIONS) {
      if (pkg[section] !== undefined && !isRecord(pkg[section])) {
        findings.push(
          `malformed ${section} section: expected an object of package names`,
        );
      }
    }
  }
  const names = dependencyNameSets(pkg);
  for (const section of SECTIONS) {
    const allowed = new Set(
      Array.isArray(approved?.[section]) ? approved[section] : [],
    );
    for (const name of names[section]) {
      if (!allowed.has(name)) {
        findings.push(
          `unapproved ${section} package name: ${name} (requires explicit maintainer approval recorded in the OpenSpec change)`,
        );
      }
    }
  }
  return findings;
}
