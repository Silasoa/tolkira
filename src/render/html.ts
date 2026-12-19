import type { Envelope } from '@cucumber/messages';
import { buildLoadedRun, type LoadedRun } from '../loaded-run.js';
import type { RenderCallOptions } from '../options.js';
import { renderRunChunks } from './chunks.js';

export { inlineScriptHashes, renderRunChunks } from './chunks.js';

// `renderRun` trusts the run; `renderHtml` below is the direct/test wrapper.
export async function renderRun(
  run: LoadedRun,
  options: RenderCallOptions = {},
): Promise<string> {
  return renderRunChunks(run, options).chunks.join('');
}

export async function renderHtml(
  envelopes: Envelope[],
  options: RenderCallOptions = {},
): Promise<string> {
  return renderRun(buildLoadedRun(envelopes), options);
}
