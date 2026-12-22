import { constants } from 'node:fs';
import { open } from 'node:fs/promises';

/** Reports a rejected sidecar shape; the message prefix is the caller's. */
type RejectSidecar = (reason: string) => never;

/** 'strict' rejects invalid UTF-8; 'lossy' keeps U+FFFD replacement. */
type SidecarDecoding = 'strict' | 'lossy';

export interface ReadCappedTextOptions {
  /** Rejects the file's shape or bytes with the caller's own prefix. */
  reject: RejectSidecar;
  /** The byte cap; a larger file is rejected before any content is read. */
  cap: number;
  /** The over-cap reason; each sidecar names its own cap (and suffix). */
  capReason: string;
  /** How the read bytes become text; the two sidecar policies differ. */
  decoding: SidecarDecoding;
  /** Keep one leading U+FEFF instead of stripping it. */
  stripBom?: boolean;
  /** Receives the descriptor size after shape/cap checks and before reading. */
  onSize?: (size: number) => void;
}

/**
 * Opens non-blocking, checks regular/cap, reads at most descriptor size and
 * strips one leading BOM unless `stripBom` is false; I/O errors throw raw.
 */
export async function readCappedText(
  file: string,
  options: ReadCappedTextOptions,
): Promise<string> {
  // O_NONBLOCK is undefined on Windows; the regular-file checks do the work.
  const handle = await open(file, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    // Stats the opened descriptor; a check-to-open path swap cannot slip past.
    const info = await handle.stat();
    if (!info.isFile()) options.reject('not a regular file');
    if (info.size > options.cap) options.reject(options.capReason);
    options.onSize?.(info.size);
    const size = info.size;
    const buffer = Buffer.alloc(size);
    let offset = 0;
    while (offset < size) {
      const { bytesRead } = await handle.read(
        buffer,
        offset,
        size - offset,
        offset,
      );
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    let text: string;
    if (options.decoding === 'strict') {
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(
          buffer.subarray(0, offset),
        );
      } catch {
        return options.reject('not valid UTF-8');
      }
    } else {
      text = buffer.toString('utf8', 0, offset);
    }
    if (options.stripBom === false) return text;
    // Exactly one leading UTF-8 BOM.
    return text.codePointAt(0) === 0xfeff ? text.slice(1) : text;
  } finally {
    await handle.close().catch(() => undefined);
  }
}
