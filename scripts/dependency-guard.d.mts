export interface DependencyNameSets {
  dependencies: string[];
  peerDependencies: string[];
  optionalDependencies: string[];
  devDependencies: string[];
}

export interface DependencyManifest {
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

export function dependencyNameSets(pkg: unknown): DependencyNameSets;

export function evaluateDependencyNames(
  pkg: unknown,
  approved: DependencyNameSets,
): string[];
