import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

function directoryLinkType(): 'junction' | 'dir' {
  return process.platform === 'win32' ? 'junction' : 'dir';
}

// Symlinks are the only hostile shape Windows may refuse without Developer
// Mode or an elevated token. Probe the capability once and skip only that
// case, never the reader behaviour it guards.
export function symlinkSupported(type: 'file' | 'dir'): boolean {
  const root = mkdtempSync(path.join(tmpdir(), 'tolkira-symlink-probe-'));
  try {
    const target = path.join(root, type === 'file' ? 'target.txt' : 'target');
    if (type === 'file') writeFileSync(target, 'x');
    else mkdirSync(target);
    symlinkSync(target, path.join(root, 'link'), type);
    return true;
  } catch {
    return false;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

export function directoryLinksSupported(): boolean {
  const root = mkdtempSync(
    path.join(tmpdir(), 'tolkira-directory-link-probe-'),
  );
  try {
    const target = path.join(root, 'target');
    mkdirSync(target);
    symlinkSync(target, path.join(root, 'link'), directoryLinkType());
    return true;
  } catch {
    return false;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function falseForRefusedLink(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException).code;
  if (code === 'EPERM' || code === 'EACCES') return false;
  throw error;
}

export async function tryFileSymlink(
  target: string,
  link: string,
): Promise<boolean> {
  try {
    await symlink(target, link, 'file');
    return true;
  } catch (error) {
    return falseForRefusedLink(error);
  }
}

export async function tryDirectorySymlink(
  target: string,
  link: string,
): Promise<boolean> {
  try {
    await symlink(target, link, directoryLinkType());
    return true;
  } catch (error) {
    return falseForRefusedLink(error);
  }
}
