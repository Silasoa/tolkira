import type {
  BaselineBlock,
  BaselineComparison,
  BaselineCounts,
  BaselineScenario,
} from '../src/baseline.js';

export interface BaselineLists {
  newFailures: BaselineScenario[];
  fixed: BaselineScenario[];
}

/** Reads the S4 named lists without depending on the still-missing type fields. */
export function listsOf(block: BaselineBlock): BaselineLists {
  const data = JSON.parse(JSON.stringify(block)) as {
    newFailures?: unknown;
    fixed?: unknown;
  };
  if (!Array.isArray(data.newFailures)) {
    throw new TypeError('baseline.newFailures is missing');
  }
  if (!Array.isArray(data.fixed)) {
    throw new TypeError('baseline.fixed is missing');
  }
  return {
    newFailures: data.newFailures as BaselineScenario[],
    fixed: data.fixed as BaselineScenario[],
  };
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

export function scriptBlocks(html: string): ScriptBlock[] {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map(
    (match) => ({
      attributes: match[1] ?? '',
      content: match[2] ?? '',
    }),
  );
}

export function javascriptScripts(html: string): string[] {
  return scriptBlocks(html)
    .filter(
      (block) =>
        !/type\s*=\s*["']application\/json["']/i.test(block.attributes),
    )
    .map((block) => block.content);
}
