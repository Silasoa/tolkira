import { randomUUID } from 'node:crypto';
import {
  mkdir,
  open,
  rename,
  rm,
  stat,
  writeFile,
  type FileHandle,
} from 'node:fs/promises';
import path from 'node:path';
import { collectReportFiles } from './input/files.js';
import { canonicalPath, samePath } from './path-identity.js';
import { oneLine } from './text.js';

export interface OutputOverwriteOptions {
  /**
   * Recognizes a previous output at the output path; supplied by the CLI so the
   * compat shim does not bundle the prefix helper.
   */
  isWrittenOutput?: (file: string) => Promise<boolean>;
}

/** True when writing `output` would replace an input file or the logo. */
export async function outputOverwritesInput(
  inputs: string[],
  output: string,
  logo?: string,
  options: OutputOverwriteOptions = {},
): Promise<boolean> {
  // Exact-spelling branch and missing-intermediate stat fallback.
  const outputPath = path.resolve(output);
  // The spelled stat is the fast path; a missing intermediate makes it fail, so
  // stat the rename target (canonical parent + kept leaf), which is what `mkdir`
  // + `rename` produce. A genuinely new target still returns false before the
  // input scan.
  // Same canonical-parent + kept-leaf formula as targetPath (kept inline for the
  // compat bundle).
  const outputInfo =
    (await stat(output).catch(() => undefined)) ??
    (await stat(
      path.join(canonicalPath(path.dirname(output)), path.basename(output)),
    ).catch(() => undefined));
  if (!outputInfo?.isFile()) return false;

  if (logo) {
    const logoInfo = await stat(logo).catch(() => undefined);
    if (logoInfo?.isFile() && samePath(logo, output)) return true;
  }

  for (const input of inputs) {
    const inputInfo = await stat(input).catch(() => undefined);
    if (!inputInfo) continue;
    if (inputInfo.isFile() && samePath(input, output)) return true;
    if (inputInfo.isDirectory()) {
      for (const file of await collectReportFiles(input)) {
        if (!samePath(file, output)) continue;
        if (
          options.isWrittenOutput !== undefined &&
          (await options.isWrittenOutput(file))
        ) {
          // The write replaces only the exact output spelling; on a
          // case-sensitive volume a case-folded sibling can be a real input,
          // so scan on unless this is the exact output path.
          if (path.resolve(file) === outputPath) break;
          continue;
        }
        return true;
      }
    }
  }
  return false;
}

function reportWriteError(output: string, error: unknown): Error {
  const code =
    error instanceof Error && 'code' in error && typeof error.code === 'string'
      ? error.code
      : undefined;
  return new Error(
    `Cannot write report to ${oneLine(output)}${code ? ` (${code})` : ''}`,
    { cause: error },
  );
}

export async function writeAtomic(
  output: string,
  content: string | Uint8Array,
): Promise<void> {
  const directory = path.dirname(output);
  await mkdir(directory, { recursive: true });
  const temp = path.join(
    directory,
    `.${path.basename(output)}.${randomUUID()}.tmp`,
  );

  try {
    await writeFile(temp, content, {
      encoding: 'utf8',
      mode: 0o600,
      flag: 'wx',
    });
    await rename(temp, output);
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined);
    throw error;
  }
}

/** Writes every UTF-8 byte of one chunk, rejecting a zero-progress write. */
async function writeChunk(handle: FileHandle, chunk: string): Promise<void> {
  const buffer = Buffer.from(chunk, 'utf8');
  let offset = 0;
  while (offset < buffer.length) {
    const { bytesWritten } = await handle.write(
      buffer,
      offset,
      buffer.length - offset,
    );
    if (!Number.isFinite(bytesWritten) || bytesWritten <= 0) {
      throw new Error('write made no progress');
    }
    offset += bytesWritten;
  }
}

/**
 * Buffered chunk writer: same atomic temp-file contract as `writeAtomic`, with
 * serialized awaited writes and iteration errors rethrown untouched.
 */
export async function writeAtomicChunks(
  output: string,
  chunks: Iterable<string> | AsyncIterable<string>,
): Promise<void> {
  const directory = path.dirname(output);
  try {
    await mkdir(directory, { recursive: true });
  } catch (error) {
    throw reportWriteError(output, error);
  }
  const temp = path.join(
    directory,
    `.${path.basename(output)}.${randomUUID()}.tmp`,
  );
  let handle: FileHandle;
  try {
    handle = await open(temp, 'wx', 0o600);
  } catch (error) {
    throw reportWriteError(output, error);
  }

  let closeAttempted = false;
  let failed = false;
  let primary: unknown;
  let wrapPrimary = false;
  try {
    for await (const chunk of chunks) {
      try {
        await writeChunk(handle, chunk);
      } catch (error) {
        wrapPrimary = true;
        throw error;
      }
    }
    try {
      closeAttempted = true;
      await handle.close();
    } catch (error) {
      wrapPrimary = true;
      throw error;
    }
    try {
      await rename(temp, output);
    } catch (error) {
      wrapPrimary = true;
      throw error;
    }
  } catch (error) {
    failed = true;
    primary = error;
  } finally {
    if (!closeAttempted) {
      await handle.close().catch(() => undefined);
    }
  }
  if (!failed) return;
  await rm(temp, { force: true }).catch(() => undefined);
  if (wrapPrimary) throw reportWriteError(output, primary);
  await Promise.reject(primary);
}
