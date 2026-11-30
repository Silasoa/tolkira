import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { collectReportFiles } from './input/files.js';
import { samePath } from './path-identity.js';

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
  // Lexical, exact-spelling branch only.
  const outputPath = path.resolve(output);
  // `stat` and `samePath` take the spelling: the OS resolves a `..` after a link
  // to the write target. A missing intermediate makes the spelled stat fail, but
  // `mkdir` creates it and the lexical path is still the `..` target; stat it so
  // a real input behind it is not skipped. A genuinely new target still returns
  // false before the input scan.
  const outputInfo =
    (await stat(output).catch(() => undefined)) ??
    (await stat(outputPath).catch(() => undefined));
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
