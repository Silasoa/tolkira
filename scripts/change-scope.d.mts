// Strict TypeScript/NodeNext declarations for the pure predicate exported by
// scripts/change-scope.mjs. The CLI main is guarded so tests can import it
// without running git.

export function isDocsOnly(paths: readonly string[]): boolean;
