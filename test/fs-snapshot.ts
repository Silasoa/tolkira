import { open } from 'node:fs/promises';

export interface FileSnapshot {
  bytes: Buffer;
  text: string;
  size: number;
  mtimeMs: number;
  mode: number;
}

/** Reads bytes and metadata from the same opened descriptor, avoiding path races. */
export async function snapshotFile(file: string): Promise<FileSnapshot> {
  const handle = await open(file, 'r');
  try {
    const info = await handle.stat();
    const bytes = await handle.readFile();
    return {
      bytes,
      text: bytes.toString('utf8'),
      size: info.size,
      mtimeMs: info.mtimeMs,
      mode: info.mode,
    };
  } finally {
    await handle.close();
  }
}
