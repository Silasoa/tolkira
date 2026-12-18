import { realpathSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { oneLine } from './text.js';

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
    // `.native` asks the OS; the JS `realpathSync` collapses `..` lexically on
    // POSIX before following the link, which is the B-089 split.
    return realpathSync.native(file);
  } catch {
    return undefined;
  }
}

// Canonicalizes a path even when the file itself is missing. Windows normalises
// `..` lexically before the walk (its order before a reparse point); POSIX
// keeps the spelling because the kernel applies `..` after a link. Each
// existing component then resolves in order, so a link after a missing segment
// is still resolved; the missing tail is lexical only until an existing
// component is reached. Case folds on Windows and macOS.
export function canonicalPath(file: string): string {
  // Windows `path.resolve` also handles a drive-relative C:foo against the
  // per-drive cwd.
  const spelled =
    process.platform === 'win32'
      ? path.resolve(file)
      : path.isAbsolute(file)
        ? file
        : `${process.cwd()}${path.sep}${file}`;
  let current = path.parse(spelled).root;
  for (const part of spelled.slice(current.length).split(path.sep)) {
    if (part === '..') {
      current = path.dirname(current);
      continue;
    }
    if (part === '' || part === '.') continue;
    const candidate = path.join(current, part);
    current = existingRealPath(candidate) ?? candidate;
  }
  return foldCase(current);
}

/**
 * True when both paths name the same file. POSIX resolves each existing
 * component in order, while Windows normalises `..` lexically before the walk
 * (its order before a reparse point), so a `..` after a link and a link after a
 * missing segment follow the OS (the missing tail is lexical only until an
 * existing component is reached); case folds on Windows and macOS. The leaf is
 * resolved as well: an existing link to a file names its target, while a
 * dangling leaf link keeps its spelling.
 */
export function samePath(a: string, b: string): boolean {
  return canonicalPath(a) === canonicalPath(b);
}

// The rename target: the parent is resolved through the OS, the leaf is kept
// because `rename` replaces the leaf entry. This is deliberately not
// `canonicalPath(file)`.
function targetPath(file: string): string {
  return path.join(canonicalPath(path.dirname(file)), path.basename(file));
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

function invalidAttachmentRoot(option: string, value: unknown): Error {
  let text: string;
  if (typeof value === 'string') {
    text = value;
  } else {
    try {
      text = String(value);
    } catch {
      text = typeof value;
    }
  }
  return new Error(
    `Invalid ${option} "${oneLine(text)}". Use an existing directory.`,
  );
}

/**
 * Validates explicit attachment roots and returns their real directory paths,
 * deduplicated in first-seen order. `undefined` keeps the default roots; `[]`
 * is an explicit deny-all list.
 */
export async function normalizeAttachmentRoots(
  value: unknown,
  option = 'attachmentRoots',
): Promise<string[] | undefined> {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    throw new TypeError(`${option} must be an array of directory paths.`);
  }
  const roots: string[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (typeof entry !== 'string' || entry.trim() === '') {
      throw invalidAttachmentRoot(option, entry);
    }
    const resolved = await realpath(
      path.isAbsolute(entry) ? entry : path.resolve(entry),
    ).catch(() => undefined);
    const info = resolved
      ? await stat(resolved).catch(() => undefined)
      : undefined;
    if (!resolved || !info?.isDirectory()) {
      throw invalidAttachmentRoot(option, entry);
    }
    if (seen.has(resolved)) continue;
    seen.add(resolved);
    roots.push(resolved);
  }
  return roots;
}
