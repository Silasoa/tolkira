import type { ReportStatus } from '../report/status.js';
import { worstExecutedStatus } from '../report/status.js';
import type {
  ReportFeature,
  ReportOutline,
  ReportRule,
  ReportScenario,
} from '../report/types.js';
import { compareStatus } from './format.js';

export interface LayoutItem {
  kind: 'scenario' | 'outline';
  status: ReportStatus;
  order: number;
  ruleId?: string;
  scenario?: ReportScenario;
  outline?: ReportOutline;
  rows?: ReportScenario[];
}

export interface LayoutRuleBlock {
  kind: 'rule';
  status: ReportStatus;
  order: number;
  rule: ReportRule;
  items: LayoutItem[];
}

export interface FeatureLayout {
  idIndex: Map<string, number>;
  topItems: Array<LayoutItem | LayoutRuleBlock>;
}

/**
 * Pure feature-row plan: stable row ids, outline groups ordered by examples,
 * rule blocks and status-first top-level order. Does not mutate its inputs.
 */
export function planFeature(
  feature: ReportFeature,
  scenarios: ReportScenario[],
): FeatureLayout {
  /*
// Triage and row anchors share this severity order; grouping only changes
// the display order, never the ids.
  */
  const idIndex = new Map(
    scenarios.map((scenario, index) => [scenario.id, index]),
  );
  const inputIndex = new Map(
    feature.scenarios.map((scenario, index) => [scenario.id, index]),
  );
  const groups = new Map<
    string,
    {
      outline: ReportOutline;
      rows: ReportScenario[];
      order: number;
      ruleId?: string;
    }
  >();
  const items: LayoutItem[] = [];
  for (const scenario of feature.scenarios) {
    if (scenario.outline) {
      const group = groups.get(scenario.outline.id) ?? {
        outline: scenario.outline,
        rows: [],
        order: inputIndex.get(scenario.id) ?? 0,
        ...(scenario.rule ? { ruleId: scenario.rule.id } : {}),
      };
      group.rows.push(scenario);
      groups.set(scenario.outline.id, group);
    } else {
      items.push({
        kind: 'scenario',
        status: scenario.status,
        order: inputIndex.get(scenario.id) ?? 0,
        ...(scenario.rule ? { ruleId: scenario.rule.id } : {}),
        scenario,
      });
    }
  }
  for (const group of groups.values()) {
    group.rows.sort((a, b) => {
      const outlineA = a.outline;
      const outlineB = b.outline;
      if (!outlineA || !outlineB) return 0;
      return (
        outlineA.examplesIndex - outlineB.examplesIndex ||
        outlineA.exampleIndex - outlineB.exampleIndex
      );
    });
    items.push({
      kind: 'outline',
      status: worstExecutedStatus(group.rows),
      order: group.order,
      ...(group.ruleId ? { ruleId: group.ruleId } : {}),
      outline: group.outline,
      rows: group.rows,
    });
  }
  items.sort((a, b) => {
    const status = compareStatus(a.status, b.status);
    return status !== 0 ? status : a.order - b.order;
  });

  const featureItems: LayoutItem[] = [];
  const ruleBlocks = new Map<
    string,
    { rule: ReportRule; items: LayoutItem[]; order: number }
  >();
  for (const item of items) {
    const rule = item.scenario?.rule ?? item.rows?.[0]?.rule;
    if (!item.ruleId || !rule) {
      featureItems.push(item);
      continue;
    }
    const block = ruleBlocks.get(item.ruleId) ?? {
      rule,
      items: [],
      order: item.order,
    };
    block.items.push(item);
    block.order = Math.min(block.order, item.order);
    ruleBlocks.set(item.ruleId, block);
  }
  const topItems: Array<LayoutItem | LayoutRuleBlock> = [
    ...featureItems,
    ...[...ruleBlocks.values()].map((block): LayoutRuleBlock => ({
      kind: 'rule',
      status: worstExecutedStatus(
        block.items.flatMap((item) =>
          item.scenario ? [item.scenario] : (item.rows ?? []),
        ),
      ),
      order: block.order,
      rule: block.rule,
      items: block.items,
    })),
  ];
  topItems.sort((a, b) => {
    const status = compareStatus(a.status, b.status);
    return status !== 0 ? status : a.order - b.order;
  });
  return { idIndex, topItems };
}
