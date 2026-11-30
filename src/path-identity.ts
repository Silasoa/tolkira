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

// Makes the spelling absolute without collapsing `.`/`..`, so the walk below
// lets the OS apply them in its own order.
function absoluteSpelling(file: string): string {
  if (path.isAbsolute(file)) return file;
  // shortcut: a drive-relative spelling (C:foo) is resolved against a per-drive
  // cwd the spelled walk cannot express; keep today's lexical answer. Upgrade if
  // drive-relative output paths become supported.
  if (path.parse(file).root !== '') return path.resolve(file);
  return `${process.cwd()}${path.sep}${file}`;
}

// Canonicalizes a path even when the file itself is missing: walk the spelling
// upward, let the OS resolve the first existing prefix (so a `..` after a link
// follows the kernel order), keep the unresolved tail and fold case.
function canonicalPath(file: string): string {
  const spelled = absoluteSpelling(file);
  let current = spelled;
  const tail: string[] = [];
  for (;;) {
    const real = existingRealPath(current);
    if (real !== undefined) return foldCase(path.join(real, ...tail));
    const parent = path.dirname(current);
    if (parent === current) return foldCase(path.resolve(spelled));
    tail.unshift(path.basename(current));
    current = parent;
  }
}

/**
 * True when both paths name the same file. Each spelling is walked as given,
 * so the OS resolves the first existing prefix through symlinks and junctions
 * (including a `..` after a link); the missing tail is lexical and case is
 * folded on Windows and macOS. The leaf is resolved as well: a link to a file
 * names its target.
 */
export function samePath(a: string, b: string): boolean {
  return canonicalPath(a) === canonicalPath(b);
}

// The rename target: the parent is resolved through the OS, the leaf is kept
// because `rename` replaces the leaf entry (a symlink at the leaf is not
// followed by the write). This is deliberately not `canonicalPath(file)`.
function targetPath(file: string): string {
  const spelled = absoluteSpelling(file);
  return path.join(
    canonicalPath(path.dirname(spelled)),
    path.basename(spelled),
  );
}

/**
 * True when `file` names `parent` or would be written inside it, even when
 * `file` does not exist yet. The parent is resolved through the OS like the
 * write. The leaf is deliberately kept: `rename` replaces the leaf entry and
 * does not follow a leaf link, so a link at the leaf stays where it is.
 */
export function isInside(parent: string, file: string): boolean {
  let current = targetPath(file);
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
