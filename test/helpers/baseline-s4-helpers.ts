import type {
  BaselineBlock,
  BaselineComparison,
  BaselineCounts,
  BaselineScenario,
} from '../../src/baseline.js';

export interface BaselineLists {
  newFailures: BaselineScenario[];
  fixed: BaselineScenario[];
}

export function listsOf(block: BaselineBlock): BaselineLists {
  return { newFailures: block.newFailures, fixed: block.fixed };
}

export function comparisonWithLists(
  newFailures: BaselineScenario[],
  fixed: BaselineScenario[],
  overrides: {
    counts?: Partial<BaselineCounts>;
    notInThisRun?: BaselineScenario[];
    status?: BaselineBlock['status'];
  } = {},
): BaselineComparison {
  const notInThisRun = overrides.notInThisRun ?? [];
  const block = {
    status: overrides.status ?? 'failed',
    counts: {
      newFailures: newFailures.length,
      fixed: fixed.length,
      stillFailing: 0,
      other: 0,
      notInThisRun: notInThisRun.length,
      added: 0,
      ambiguous: 0,
      ...overrides.counts,
    },
    newFailures,
    fixed,
    notInThisRun,
  };
  return { block, changes: new Map() };
}

export interface ScriptBlock {
  attributes: string;
  content: string;
}

const TAG_SPACE = new Set([0x09, 0x0a, 0x0c, 0x0d, 0x20]);

function isTagBoundary(code: number): boolean {
  return TAG_SPACE.has(code) || code === 0x2f || code === 0x3e;
}

function lowerMatches(html: string, index: number, lower: string): boolean {
  if (index + lower.length > html.length) return false;
  for (let offset = 0; offset < lower.length; offset += 1) {
    let code = html.codePointAt(index + offset) ?? 0;
    if (code >= 0x41 && code <= 0x5a) code += 0x20;
    if (code !== lower.codePointAt(offset)) return false;
  }
  return true;
}

function findStartTag(html: string, from: number): number {
  for (let index = from; index < html.length; index += 1) {
    if (html.codePointAt(index) !== 0x3c) continue;
    if (!lowerMatches(html, index, '<script')) continue;
    if (!isTagBoundary(html.codePointAt(index + 7) ?? 0)) continue;
    return index;
  }
  return -1;
}

function findTagEnd(html: string, from: number): number {
  let quote = 0;
  for (let index = from; index < html.length; index += 1) {
    const code = html.codePointAt(index) ?? 0;
    if (quote !== 0) {
      if (code === quote) quote = 0;
    } else if (code === 0x22 || code === 0x27) {
      quote = code;
    } else if (code === 0x3e) {
      return index;
    }
  }
  return -1;
}

function findEndTag(html: string, from: number): number {
  for (let index = from; index < html.length; index += 1) {
    if (html.codePointAt(index) !== 0x3c) continue;
    if (!lowerMatches(html, index, '</script')) continue;
    if (!isTagBoundary(html.codePointAt(index + 8) ?? 0)) continue;
    return index;
  }
  return -1;
}

// Linear HTML-compliant scanner: attributes end at an unquoted `>`, and an end
// tag starts with `</script` followed by whitespace, `/` or `>`.
export function scriptBlocks(html: string): ScriptBlock[] {
  const blocks: ScriptBlock[] = [];
  let position = 0;
  while (position < html.length) {
    const start = findStartTag(html, position);
    if (start === -1) break;
    const attributeStart = start + '<script'.length;
    const tagEnd = findTagEnd(html, attributeStart);
    if (tagEnd === -1) break;
    const contentStart = tagEnd + 1;
    const endStart = findEndTag(html, contentStart);
    if (endStart === -1) break;
    const endClose = html.indexOf('>', endStart + '</script'.length);
    if (endClose === -1) break;
    blocks.push({
      attributes: html.slice(attributeStart, tagEnd),
      content: html.slice(contentStart, endStart),
    });
    position = endClose + 1;
  }
  return blocks;
}

export function javascriptScripts(html: string): string[] {
  return scriptBlocks(html)
    .filter(
      (block) =>
        !/type\s*=\s*["']application\/json["']/i.test(block.attributes),
    )
    .map((block) => block.content);
}
