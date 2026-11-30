import { open, readdir, type FileHandle } from 'node:fs/promises';
import path from 'node:path';

const SUPPORTED_EXTENSIONS = new Set(['.json', '.jsonl', '.ndjson', '.xml']);
const WRITTEN_OUTPUT_PREFIXES = ['<!doctype html>', '## '] as const;
const OUTPUT_PREFIX_BYTES = 16;

const MAX_DIRECTORY_DEPTH = 20;
const IGNORED_DIRECTORIES = new Set(['node_modules', '.git', '.hg', '.svn']);

export async function collectReportFiles(
  directory: string,
  depth = 0,
): Promise<string[]> {
  if (depth > MAX_DIRECTORY_DEPTH) {
    throw new Error(
      `Input directory nesting exceeds ${MAX_DIRECTORY_DEPTH} levels: ${directory}`,
    );
  }
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    // Symlinks could loop or read outside the input tree.
    if (entry.isSymbolicLink()) continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRECTORIES.has(entry.name)) continue;
      files.push(...(await collectReportFiles(full, depth + 1)));
      continue;
    }
    if (!entry.isFile()) continue;
    if (!SUPPORTED_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      continue;
    }
    files.push(full);
  }
  return files;
}

/**
 * True when the first bytes are a prefix this tool writes. A scanned file at an
 * explicit output path with this prefix is a previous output, not an input.
 */
export async function hasWrittenOutputPrefix(file: string): Promise<boolean> {
  // shortcut: the planner reads 16 bytes of the named output to recognize a
  // previous output; a file swapped after the check can still be replaced,
  // which is the explicit output path; revisit if output paths become untrusted.
  let handle: FileHandle;
  try {
    handle = await open(file, 'r');
  } catch {
    return false;
  }
  try {
    const buffer = Buffer.alloc(OUTPUT_PREFIX_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, OUTPUT_PREFIX_BYTES, 0);
    const prefix = buffer.toString('utf8', 0, bytesRead);
    return WRITTEN_OUTPUT_PREFIXES.some((value) => prefix.startsWith(value));
  } catch {
    return false;
  } finally {
    await handle.close().catch(() => undefined);
  }
}
