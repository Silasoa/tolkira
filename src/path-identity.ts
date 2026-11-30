import { realpathSync } from 'node:fs';
import { realpath } from 'node:fs/promises';
import path from 'node:path';

function foldCase(value: string): string {
  return process.platform === 'win32' || process.platform === 'darwin'
    ? value.toLowerCase()
    : value;
}

/**
 * The case-folded key of an already-resolved path: lowercase on Windows and
 * macOS, unchanged elsewhere. Use with `realPathOf` for identity sets.
 */
export function pathKey(file: string): string {
  return foldCase(file);
}

function existingRealPath(file: string): string | undefined {
  try {
    return realpathSync(file);
  } catch {
    return undefined;
  }
}

// Canonicalizes a path even when the file itself is missing: resolve the
// nearest existing ancestor through symlinks, keep the rest as given, then
// fold case on case-insensitive filesystems.
function canonicalPath(file: string): string {
  const resolved = path.resolve(file);
  let current = resolved;
  const tail: string[] = [];
  for (;;) {
    const real = existingRealPath(current);
    if (real !== undefined) return foldCase(path.join(real, ...tail));
    const parent = path.dirname(current);
    if (parent === current) return foldCase(resolved);
    tail.unshift(path.basename(current));
    current = parent;
  }
}

/**
 * True when both paths name the same file. Resolves `.`/`..` lexically first,
 * resolves the nearest existing ancestor through symlinks and junctions, keeps
 * only the unresolved tail and folds case on Windows and macOS.
 */
export function samePath(a: string, b: string): boolean {
  return canonicalPath(a) === canonicalPath(b);
}

/**
 * True when `file` names `parent` or sits inside it, even when `file` does not
 * exist yet. Canonicalizes each ancestor with `samePath`, so a symlinked or
 * junctioned parent resolves before the comparison.
 */
export function isInside(parent: string, file: string): boolean {
  let current = path.resolve(file);
  for (;;) {
    if (samePath(current, parent)) return true;
    const next = path.dirname(current);
    if (next === current) return false;
    current = next;
  }
}

/**
 * True when absolute, already-resolved `target` names `root` or sits inside
 * it. Lexical only: no I/O, no symlink resolution, no case fold beyond the
 * platform's own `path.relative` rule. Callers pass realpath'ed strings.
 */
export function isContained(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return (
    relative === '' ||
    (!path.isAbsolute(relative) &&
      relative !== '..' &&
      !relative.startsWith(`..${path.sep}`))
  );
}

/**
 * The OS real path of `file`, or the resolved path when the OS cannot resolve
 * it (missing file, unreadable ancestor). No case fold.
 */
export async function realPathOf(file: string): Promise<string> {
  try {
    return await realpath(file);
  } catch {
    return path.resolve(file);
  }
}
