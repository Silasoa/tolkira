import type { Envelope } from '@cucumber/messages';
import { buildLoadedRun, type LoadedRun } from '../loaded-run.js';
import type { RenderCallOptions } from '../options.js';
import {
  inlineScriptHashes as hashInlineScripts,
  renderRunChunksImpl,
  type RunChunksResult,
} from '../run-chunks.js';

export type { RunChunksResult };

/** Hashes the exact final inline script markups in document order. */
export function inlineScriptHashes(scripts: Iterable<string>): string[] {
  return hashInlineScripts(scripts);
}

/**
 * Buffered chunk renderer: builds complete HTML fragments in document order
 * into one array; not true constant-memory streaming.
 */
export async function renderRunChunks(
  run: LoadedRun,
  options: RenderCallOptions = {},
): Promise<RunChunksResult> {
  return renderRunChunksImpl(run, options);
}

// `renderRun` trusts the run; `renderHtml` below is the direct/test wrapper.
export async function renderRun(
  run: LoadedRun,
  options: RenderCallOptions = {},
): Promise<string> {
  return (await renderRunChunks(run, options)).chunks.join('');
}

export async function renderHtml(
  envelopes: Envelope[],
  options: RenderCallOptions = {},
): Promise<string> {
  return renderRun(buildLoadedRun(envelopes), options);
}
