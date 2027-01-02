import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { ReportStatus } from '../../src/report/status.js';
import type {
  ReportFeature,
  ReportOutline,
  ReportRule,
  ReportScenario,
} from '../../src/report/types.js';
import {
  planFeature,
  type FeatureLayout,
  type LayoutItem,
  type LayoutRuleBlock,
} from '../../src/render/feature-layout.js';

const RENDER = fileURLToPath(new URL('../../src/render/', import.meta.url));

function renderSource(name: string): string {
  return readFileSync(`${RENDER}${name}.ts`, 'utf8');
}

function importSpecifiers(source: string): string[] {
  return [
    ...source.matchAll(/\b(?:from|import)\s*(?:\(\s*)?['"]([^'"]+)['"]/g),
  ].map((match) => match[1] as string);
}

function namedImports(source: string, specifier: string): string[] {
  const names: string[] = [];
  const pattern = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(pattern)) {
    if (match[2] !== specifier) continue;
    for (const entry of (match[1] ?? '').split(',')) {
      const name = entry
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0];
      if (name !== undefined && name.length > 0) names.push(name);
    }
  }
  return names;
}

function outline(overrides: Partial<ReportOutline> = {}): ReportOutline {
  return {
    id: 'o1',
    keyword: 'Scenario Outline',
    name: 'Outline',
    description: 'Outline description',
    tags: [],
    examplesId: 'ex1',
    examplesKeyword: 'Examples',
    examplesName: 'Examples',
    examplesDescription: 'Examples description',
    examplesTags: [],
    examplesIndex: 1,
    exampleIndex: 1,
    ...overrides,
  };
}

function rule(overrides: Partial<ReportRule> = {}): ReportRule {
  return {
    id: 'r1',
    keyword: 'Rule',
    name: 'Rule',
    description: 'Rule description',
    tags: [],
    backgrounds: [],
    ...overrides,
  };
}

function scenario(
  overrides: Partial<ReportScenario> & { id: string },
): ReportScenario {
  return {
    name: overrides.id,
    keyword: 'Scenario',
    description: 'Scenario description',
    uri: 'features/test.feature',
    featureName: 'Feature',
    status: 'passed',
    executed: true,
    durationMs: 0,
    attempt: 0,
    ownTags: [],
    tags: [],
    steps: [],
    hooks: [],
    attachments: [],
    extraAttachments: [],
    ...overrides,
  };
}

function feature(
  scenarios: ReportScenario[],
  overrides: Partial<ReportFeature> = {},
): ReportFeature {
  return {
    id: 'f1',
    name: 'Feature',
    keyword: 'Feature',
    uri: 'features/test.feature',
    description: 'Feature description',
    tags: [],
    backgrounds: [],
    status: 'passed',
    durationMs: 0,
    scenarios,
    attachments: 0,
    ...overrides,
  };
}

type ItemShape =
  | {
      kind: 'scenario';
      id: string;
      status: ReportStatus;
      order: number;
      ruleId: string | null;
    }
  | {
      kind: 'outline';
      outlineId: string;
      rowIds: string[];
      status: ReportStatus;
      order: number;
      ruleId: string | null;
    };

type TopShape =
  | ItemShape
  | {
      kind: 'rule';
      ruleId: string;
      status: ReportStatus;
      order: number;
      items: ItemShape[];
    };

function scenarioShape(
  id: string,
  status: ReportStatus,
  order: number,
  ruleId: string | null = null,
): ItemShape {
  return { kind: 'scenario', id, status, order, ruleId };
}

function outlineShape(
  outlineId: string,
  rowIds: string[],
  status: ReportStatus,
  order: number,
  ruleId: string | null = null,
): ItemShape {
  return { kind: 'outline', outlineId, rowIds, status, order, ruleId };
}

function ruleShape(
  ruleId: string,
  status: ReportStatus,
  order: number,
  items: ItemShape[],
): TopShape {
  return { kind: 'rule', ruleId, status, order, items };
}

function shapeItem(item: LayoutItem): ItemShape {
  if (item.kind === 'outline') {
    return outlineShape(
      item.outline?.id ?? '',
      (item.rows ?? []).map((row) => row.id),
      item.status,
      item.order,
      item.ruleId ?? null,
    );
  }
  return scenarioShape(
    item.scenario?.id ?? '',
    item.status,
    item.order,
    item.ruleId ?? null,
  );
}

function shapeTop(item: LayoutItem | LayoutRuleBlock): TopShape {
  if (item.kind === 'rule') {
    return ruleShape(
      item.rule.id,
      item.status,
      item.order,
      item.items.map(shapeItem),
    );
  }
  return shapeItem(item);
}

function shapeLayout(layout: FeatureLayout): {
  idIndex: Array<[string, number]>;
  top: TopShape[];
} {
  return {
    idIndex: [...layout.idIndex.entries()],
    top: layout.topItems.map(shapeTop),
  };
}

const ORDER_TABLE: Array<{
  name: string;
  build: () => { feature: ReportFeature; ordered: ReportScenario[] };
  idIndex: Array<[string, number]>;
  top: TopShape[];
}> = [
  {
    name: 'standalone scenarios sort by status then feature order while idIndex follows the passed display list',
    build: () => {
      const s1 = scenario({ id: 's1', status: 'failed' });
      const s2 = scenario({ id: 's2', status: 'passed' });
      return { feature: feature([s1, s2]), ordered: [s2, s1] };
    },
    idIndex: [
      ['s2', 0],
      ['s1', 1],
    ],
    top: [scenarioShape('s1', 'failed', 0), scenarioShape('s2', 'passed', 1)],
  },
  {
    name: 'outline rows order by examples then example index and take the worst executed row status',
    build: () => {
      const meta1 = outline({ examplesIndex: 1, exampleIndex: 1 });
      const meta2 = outline({ examplesIndex: 1, exampleIndex: 2 });
      const r1 = scenario({ id: 'r1', outline: meta1, status: 'passed' });
      const r2 = scenario({ id: 'r2', outline: meta2, status: 'failed' });
      return { feature: feature([r2, r1]), ordered: [r2, r1] };
    },
    idIndex: [
      ['r2', 0],
      ['r1', 1],
    ],
    top: [outlineShape('o1', ['r1', 'r2'], 'failed', 0)],
  },
  {
    name: 'rule blocks take minimum order and worst executed status with sorted item order preserved',
    build: () => {
      const ruleOne = rule();
      const passed = scenario({ id: 'a', status: 'passed', rule: ruleOne });
      const failed = scenario({ id: 'b', status: 'failed', rule: ruleOne });
      const skipped = scenario({
        id: 'c',
        status: 'skipped',
        executed: false,
        rule: ruleOne,
      });
      return {
        feature: feature([passed, failed, skipped]),
        ordered: [passed, failed, skipped],
      };
    },
    idIndex: [
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ],
    top: [
      ruleShape('r1', 'failed', 0, [
        scenarioShape('b', 'failed', 1, 'r1'),
        scenarioShape('c', 'skipped', 2, 'r1'),
        scenarioShape('a', 'passed', 0, 'r1'),
      ]),
    ],
  },
  {
    name: 'an outline item can sit inside a rule block',
    build: () => {
      const ruleOne = rule();
      const meta1 = outline({ examplesIndex: 1, exampleIndex: 1 });
      const meta2 = outline({ examplesIndex: 1, exampleIndex: 2 });
      const r1 = scenario({
        id: 'r1',
        outline: meta1,
        status: 'failed',
        rule: ruleOne,
      });
      const r2 = scenario({
        id: 'r2',
        outline: meta2,
        status: 'passed',
        rule: ruleOne,
      });
      return { feature: feature([r2, r1]), ordered: [r2, r1] };
    },
    idIndex: [
      ['r2', 0],
      ['r1', 1],
    ],
    top: [
      ruleShape('r1', 'failed', 0, [
        outlineShape('o1', ['r1', 'r2'], 'failed', 0, 'r1'),
      ]),
    ],
  },
];

describe('planFeature', () => {
  it.each(ORDER_TABLE)('$name', ({ build, idIndex, top }) => {
    const { feature: input, ordered } = build();

    expect(shapeLayout(planFeature(input, ordered))).toEqual({ idIndex, top });
  });

  it('groups outlines by outline.id rather than examplesId and keeps the first-encountered outline', () => {
    const first = outline({
      id: 'oA',
      examplesId: 'ex-shared',
      name: 'Outline A',
      examplesIndex: 2,
      exampleIndex: 1,
    });
    const secondRow = outline({
      id: 'oA',
      examplesId: 'ex-other',
      name: 'Outline A second metadata',
      examplesIndex: 1,
      exampleIndex: 3,
    });
    const other = outline({
      id: 'oB',
      examplesId: 'ex-shared',
      name: 'Outline B',
    });
    const a1 = scenario({ id: 'a1', outline: first });
    const a2 = scenario({ id: 'a2', outline: secondRow });
    const b1 = scenario({ id: 'b1', outline: other });
    const input = [a1, a2, b1];
    const layout = planFeature(feature(input), input);

    expect(shapeLayout(layout).top).toEqual([
      outlineShape('oA', ['a2', 'a1'], 'passed', 0),
      outlineShape('oB', ['b1'], 'passed', 2),
    ]);
    const [firstItem] = layout.topItems;
    expect(firstItem?.kind).toBe('outline');
    if (firstItem?.kind === 'outline') {
      expect(firstItem.outline).toBe(first);
    }
  });

  it('keeps the first-encountered outline metadata, order and ruleId before the examples sort', () => {
    const ruleOne = rule({ id: 'r1' });
    const firstMeta = outline({
      id: 'o1',
      name: 'first-encountered',
      examplesIndex: 2,
    });
    const sortedMeta = outline({
      id: 'o1',
      name: 'sorted-first',
      examplesIndex: 1,
    });
    const first = scenario({ id: 'first', outline: firstMeta, rule: ruleOne });
    const sortedFirst = scenario({
      id: 'sorted-first',
      outline: sortedMeta,
    });
    const layout = planFeature(feature([first, sortedFirst]), [
      sortedFirst,
      first,
    ]);

    expect(shapeLayout(layout)).toEqual({
      idIndex: [
        ['sorted-first', 0],
        ['first', 1],
      ],
      top: [outlineShape('o1', ['sorted-first', 'first'], 'passed', 0, 'r1')],
    });
    const [item] = layout.topItems;
    expect(item?.kind).toBe('outline');
    if (item?.kind === 'outline') {
      expect(item.outline).toBe(firstMeta);
      expect(item.outline?.name).toBe('first-encountered');
      expect(item.rows?.[0]).toBe(sortedFirst);
      expect(item.rows?.[1]).toBe(first);
      expect(item.rows?.[0]?.rule).toBeUndefined();
    }
  });

  it('keeps scenario references and only adds ruleId when the scenario has a rule', () => {
    const loose = scenario({ id: 'loose', status: 'failed' });
    const owned = scenario({ id: 'owned', status: 'passed', rule: rule() });
    const layout = planFeature(feature([loose, owned]), [loose, owned]);

    const [looseItem, block] = layout.topItems;
    expect(looseItem?.kind).toBe('scenario');
    if (looseItem?.kind === 'scenario') {
      expect(looseItem.scenario).toBe(loose);
      expect('ruleId' in looseItem).toBe(false);
    }
    expect(block?.kind).toBe('rule');
    if (block?.kind === 'rule') {
      expect(block.items[0]?.scenario).toBe(owned);
      expect(block.items[0]?.ruleId).toBe('r1');
    }
  });

  it('ignores unexecuted rows in worstExecutedStatus', () => {
    const metaA = outline({ id: 'oA', examplesIndex: 1, exampleIndex: 1 });
    const metaA2 = outline({ id: 'oA', examplesIndex: 1, exampleIndex: 2 });
    const passedA = scenario({ id: 'pA', outline: metaA, status: 'passed' });
    const unexecutedFailedA = scenario({
      id: 'uA',
      outline: metaA2,
      status: 'failed',
      executed: false,
    });
    const metaB = outline({ id: 'oB', examplesIndex: 2, exampleIndex: 1 });
    const metaB2 = outline({ id: 'oB', examplesIndex: 2, exampleIndex: 2 });
    const passedB = scenario({ id: 'pB', outline: metaB, status: 'passed' });
    const executedSkippedB = scenario({
      id: 'sB',
      outline: metaB2,
      status: 'skipped',
    });
    const input = [passedA, unexecutedFailedA, passedB, executedSkippedB];
    const layout = planFeature(feature(input), input);

    expect(shapeLayout(layout).top).toEqual([
      outlineShape('oB', ['pB', 'sB'], 'skipped', 2),
      outlineShape('oA', ['pA', 'uA'], 'passed', 0),
    ]);
  });

  it('returns unknown for an outline or rule block whose rows are all unexecuted', () => {
    const meta = outline({ id: 'o1' });
    const outlineRow = scenario({
      id: 'u1',
      outline: meta,
      status: 'failed',
      executed: false,
    });
    const ruleOne = rule({ id: 'r1' });
    const ruleRow = scenario({
      id: 'u2',
      rule: ruleOne,
      status: 'passed',
      executed: false,
    });
    const input = [outlineRow, ruleRow];
    const layout = planFeature(feature(input), input);

    expect(shapeLayout(layout).top).toEqual([
      outlineShape('o1', ['u1'], 'unknown', 0),
      ruleShape('r1', 'unknown', 1, [scenarioShape('u2', 'passed', 1, 'r1')]),
    ]);
  });

  it('treats rule blocks with mixed executed and unexecuted rows by executed rows only', () => {
    const allUnexecuted = rule({ id: 'r0' });
    const passedRule = rule({ id: 'r1' });
    const skippedRule = rule({ id: 'r2' });
    const rows = [
      scenario({
        id: 'u-fail',
        rule: allUnexecuted,
        status: 'failed',
        executed: false,
      }),
      scenario({
        id: 'u-pass',
        rule: allUnexecuted,
        status: 'passed',
        executed: false,
      }),
      scenario({ id: 'p-pass', rule: passedRule, status: 'passed' }),
      scenario({
        id: 'u-fail-2',
        rule: passedRule,
        status: 'failed',
        executed: false,
      }),
      scenario({ id: 'p-pass-2', rule: skippedRule, status: 'passed' }),
      scenario({ id: 'p-skip', rule: skippedRule, status: 'skipped' }),
    ];
    const layout = planFeature(feature(rows), rows);

    expect(shapeLayout(layout).top).toEqual([
      ruleShape('r2', 'skipped', 4, [
        scenarioShape('p-skip', 'skipped', 5, 'r2'),
        scenarioShape('p-pass-2', 'passed', 4, 'r2'),
      ]),
      ruleShape('r0', 'unknown', 0, [
        scenarioShape('u-fail', 'failed', 0, 'r0'),
        scenarioShape('u-pass', 'passed', 1, 'r0'),
      ]),
      ruleShape('r1', 'passed', 2, [
        scenarioShape('u-fail-2', 'failed', 3, 'r1'),
        scenarioShape('p-pass', 'passed', 2, 'r1'),
      ]),
    ]);
  });

  it('groups multiple rules and outlines, preserving block item order and rule objects', () => {
    const ruleA = rule({ id: 'rA', name: 'Rule A' });
    const ruleB = rule({ id: 'rB', name: 'Rule B' });
    const outlineMeta = outline({ id: 'oA' });
    const a1 = scenario({ id: 'a1', status: 'passed', rule: ruleA });
    const ao = scenario({
      id: 'ao',
      outline: outlineMeta,
      status: 'failed',
      rule: ruleA,
    });
    const b1 = scenario({ id: 'b1', status: 'failed', rule: ruleB });
    const loose = scenario({ id: 'loose', status: 'passed' });
    const input = [a1, ao, b1, loose];
    const layout = planFeature(feature(input), input);

    expect(shapeLayout(layout).top).toEqual([
      ruleShape('rA', 'failed', 0, [
        outlineShape('oA', ['ao'], 'failed', 1, 'rA'),
        scenarioShape('a1', 'passed', 0, 'rA'),
      ]),
      ruleShape('rB', 'failed', 2, [scenarioShape('b1', 'failed', 2, 'rB')]),
      scenarioShape('loose', 'passed', 3),
    ]);
    const [blockA, blockB] = layout.topItems;
    expect(blockA?.kind).toBe('rule');
    expect(blockB?.kind).toBe('rule');
    if (blockA?.kind === 'rule' && blockB?.kind === 'rule') {
      expect(blockA.rule).toBe(ruleA);
      expect(blockB.rule).toBe(ruleB);
      expect(blockA.items[0]?.outline).toBe(outlineMeta);
    }
  });

  it('sorts top-level feature items and rule blocks by status then order', () => {
    const ruleOne = rule({ id: 'r1' });
    const ruleTwo = rule({ id: 'r2' });
    const passedInRule = scenario({
      id: 'p-rule-1',
      status: 'passed',
      rule: ruleOne,
    });
    const failedStandalone = scenario({ id: 'f-standalone', status: 'failed' });
    const failedInRule = scenario({
      id: 'f-rule-2',
      status: 'failed',
      rule: ruleTwo,
    });
    const passedStandalone = scenario({ id: 'p-standalone', status: 'passed' });
    const input = [
      passedInRule,
      failedStandalone,
      failedInRule,
      passedStandalone,
    ];
    const layout = planFeature(feature(input), input);

    expect(shapeLayout(layout).top).toEqual([
      scenarioShape('f-standalone', 'failed', 1),
      ruleShape('r2', 'failed', 2, [
        scenarioShape('f-rule-2', 'failed', 2, 'r2'),
      ]),
      ruleShape('r1', 'passed', 0, [
        scenarioShape('p-rule-1', 'passed', 0, 'r1'),
      ]),
      scenarioShape('p-standalone', 'passed', 3),
    ]);
  });

  it('keeps encounter order for outline rows with equal examples coordinates', () => {
    const first = scenario({
      id: 'row-z',
      outline: outline({ examplesIndex: 1, exampleIndex: 1 }),
    });
    const second = scenario({
      id: 'row-a',
      outline: outline({ examplesIndex: 1, exampleIndex: 1 }),
    });
    const layout = planFeature(feature([first, second]), [first, second]);

    expect(shapeLayout(layout).top).toEqual([
      outlineShape('o1', ['row-z', 'row-a'], 'passed', 0),
    ]);
  });

  it('returns an empty plan for empty inputs and keeps idIndex independent of feature rows', () => {
    const empty = planFeature(feature([]), []);
    expect(empty.idIndex.size).toBe(0);
    expect(empty.topItems).toEqual([]);

    const s = scenario({ id: 's1' });
    const layout = planFeature(feature([]), [s]);
    expect([...layout.idIndex.entries()]).toEqual([['s1', 0]]);
    expect(layout.topItems).toEqual([]);
  });

  it('does not mutate its inputs and has no module state', () => {
    const ruleOne = rule({ id: 'r1' });
    const r2 = scenario({
      id: 'r2',
      outline: outline({ id: 'o1', exampleIndex: 2 }),
      rule: ruleOne,
    });
    const r1 = scenario({
      id: 'r1',
      outline: outline({ id: 'o1', exampleIndex: 1 }),
      rule: ruleOne,
    });
    const s1 = scenario({ id: 's1', status: 'failed' });
    const input = feature([r2, r1, s1]);
    const ordered = [s1, r2, r1];
    const featureSnapshot = structuredClone(input);
    const orderedSnapshot = structuredClone(ordered);

    const first = shapeLayout(planFeature(input, ordered));
    const second = shapeLayout(planFeature(input, ordered));

    expect(second).toEqual(first);
    expect(input).toEqual(featureSnapshot);
    expect(ordered).toEqual(orderedSnapshot);
    expect(input.scenarios.map((entry) => entry.id)).toEqual([
      'r2',
      'r1',
      's1',
    ]);
    expect(ordered.map((entry) => entry.id)).toEqual(['s1', 'r2', 'r1']);
  });
});

describe('feature-layout source contract', () => {
  it('keeps the planner imports to report types/status and format only', () => {
    const planner = renderSource('feature-layout');
    const specs = [...new Set(importSpecifiers(planner))].sort();

    expect(specs).toEqual([
      '../report/status.js',
      '../report/types.js',
      './format.js',
    ]);
  });

  it('exports exactly planFeature, FeatureLayout, LayoutItem and LayoutRuleBlock', () => {
    const planner = renderSource('feature-layout');
    const exports = [
      ...planner.matchAll(
        /\bexport\s+(?:async\s+)?(?:function|const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g,
      ),
    ].map((match) => match[1] as string);

    expect(exports.sort()).toEqual([
      'FeatureLayout',
      'LayoutItem',
      'LayoutRuleBlock',
      'planFeature',
    ]);
  });

  it('moves the severity-order comment verbatim above the layout block', () => {
    const planner = renderSource('feature-layout');
    const lines = planner.split('\n');
    const functionLine = lines.indexOf('export function planFeature(');
    const commentLine = lines.indexOf(
      '  // Triage and row anchors share this severity order; grouping only changes',
    );
    const idIndexLine = lines.indexOf('  const idIndex = new Map(');

    expect(functionLine).toBeGreaterThan(-1);
    expect(idIndexLine).toBeGreaterThan(-1);
    expect(commentLine).toBeGreaterThan(functionLine);
    expect(lines[commentLine + 1]).toBe(
      '  // the display order, never the ids.',
    );
    expect(idIndexLine).toBe(commentLine + 2);
  });

  it('has scenarios.ts use planFeature and the layout types', () => {
    const scenarios = renderSource('scenarios');

    expect(importSpecifiers(scenarios)).toContain('./feature-layout.js');
    expect(namedImports(scenarios, './feature-layout.js').sort()).toEqual([
      'LayoutItem',
      'LayoutRuleBlock',
      'planFeature',
    ]);
    expect(scenarios).toContain('planFeature(feature, scenarios)');
    expect(scenarios).toContain('layout.topItems');
    expect(scenarios).toContain('layout.idIndex');
  });

  it('has scenarios.ts import displayUri from display-path directly', () => {
    const scenarios = renderSource('scenarios');

    expect(importSpecifiers(scenarios)).toContain('../display-path.js');
    expect(namedImports(scenarios, '../display-path.js')).toContain(
      'displayUri',
    );
    expect(importSpecifiers(scenarios)).not.toContain('../summary.js');
  });

  it('keeps the moved layout construction, sort and comment out of scenarios.ts', () => {
    const scenarios = renderSource('scenarios');

    expect(scenarios).not.toMatch(/\binterface\s+(?:RenderItem|RuleBlock)\b/);
    expect(scenarios).not.toMatch(/\bconst\s+inputIndex\b/);
    expect(scenarios).not.toMatch(/\bconst\s+groups\b/);
    expect(scenarios).not.toMatch(/\bconst\s+ruleBlocks\b/);
    expect(scenarios).not.toContain('topItems.sort');
    expect(scenarios).not.toContain(
      '// Triage and row anchors share this severity order; grouping only changes',
    );
    expect(scenarios).not.toContain('// the display order, never the ids.');
  });
});
