import type { SkippedAttachment } from '../report/attempt-diagnostics.js';
import { outlineCoordinate } from '../report/facts.js';
import type {
  ReportBackground,
  ReportFeature,
  ReportOutline,
  ReportRule,
  ReportScenario,
} from '../report/types.js';
import type { ReportStatus } from '../report/status.js';
import { worstExecutedStatus } from '../report/status.js';
import { displayUri } from '../summary.js';
import { renderAttachment } from './attachments.js';
import { baselineBadge } from './baseline.js';
import {
  SCENARIO_ATTRIBUTE,
  encodeScenario,
  featureId,
  scenarioId,
} from './dom-contract.js';
import { escapeHtml } from './escape.js';
import {
  attentionCounts,
  compareStatus,
  dateLabel,
  durationLabel,
  executedOnly,
  featureBar,
  featureSourceLabel,
  isFlakyScenario,
  scenarioDisplayName,
  scenarioLabel,
  scenarioSourceLabel,
  statusClass,
  statusLabel,
  tagsMarkup,
} from './format.js';
import { renderDescription } from './markdown.js';
import type { MessageKey, Translator } from './i18n.js';
import { renderHook, renderStep } from './steps.js';
import type { OrderedFeature } from './types.js';

const SEARCH_MESSAGE_LIMIT = 2000;
export const UNDEFINED_LEAD = 'No step definition found.';
export const AMBIGUOUS_LEAD = 'Multiple matching step definitions found:';
const SKIP_REASON_KEYS: Record<SkippedAttachment['reason'], MessageKey> = {
  outside: 'report.attachmentSkipOutside',
  missing: 'report.attachmentSkipMissing',
  unreadable: 'report.attachmentSkipUnreadable',
  'not-regular': 'report.attachmentSkipNotRegular',
  'non-local': 'report.attachmentSkipNonLocal',
};

function backgroundText(background: ReportBackground): string {
  return [background.name, background.description].join(' ');
}

function backgroundMarkup(
  backgrounds: ReportBackground[],
  t: Translator,
): string {
  return backgrounds
    .filter((background) => background.name || background.description)
    .map((background) => {
      const name = background.name ? ` ${escapeHtml(background.name)}` : '';
      const description = renderDescription(background.description, t);
      return `<section class="background" data-background><h3 class="backgroundTitle"><span class="kw">${escapeHtml(background.keyword)}:</span>${name}</h3>${description}</section>`;
    })
    .join('');
}

function ruleSearchText(rule: ReportRule): string {
  return [
    rule.name,
    rule.description,
    ...rule.tags,
    ...rule.backgrounds.map(backgroundText),
  ].join(' ');
}

function scenarioText(scenario: ReportScenario, displayName: string): string {
  const outline = scenario.outline;
  const example = outline ? outlineCoordinate(outline) : '';
  // Grouped rows share outline metadata; index only the per-row names and the
  // inherited tags so a large outline does not repeat its descriptions per row.
  return [
    displayName,
    scenario.featureName,
    displayUri(scenario.uri),
    outline ? outline.keyword : scenario.keyword,
    ...(outline
      ? [outline.name, outline.examplesKeyword, outline.examplesName, example]
      : [scenario.description]),
    scenario.tags.join(' '),
    scenario.hooks
      .map(
        (hook) =>
          `${hook.type} ${hook.name ?? ''} ${(hook.message ?? '').slice(0, SEARCH_MESSAGE_LIMIT)}`,
      )
      .join(' '),
    scenario.steps
      .map((step) => {
        const diagnostic =
          step.status === 'undefined' || step.status === 'ambiguous'
            ? [
                step.status === 'undefined' ? UNDEFINED_LEAD : AMBIGUOUS_LEAD,
                ...(step.suggestions ?? []).flatMap((suggestion) => [
                  suggestion.language ?? '',
                  suggestion.code.slice(0, SEARCH_MESSAGE_LIMIT),
                ]),
                ...(step.definitions ?? []).flatMap((definition) => [
                  definition.pattern.slice(0, SEARCH_MESSAGE_LIMIT),
                  (definition.source ?? '').slice(0, SEARCH_MESSAGE_LIMIT),
                ]),
              ].join(' ')
            : '';
        return `${step.keyword} ${step.text} ${(step.message ?? '').slice(0, SEARCH_MESSAGE_LIMIT)} ${diagnostic}`;
      })
      .join(' '),
  ].join(' ');
}

function scenarioSummary(
  scenario: ReportScenario,
  heading: string,
  visibleName: string,
  image: ReportScenario['attachments'][number] | undefined,
  rowTags: string,
  t: Translator,
  linkLabel?: string,
): string {
  const flaky = isFlakyScenario(scenario);
  const statusCell = scenario.executed
    ? `<span class="statusCell"><span class="statusText ${statusClass(scenario.status)}">${statusLabel(scenario.status, t)}</span></span>`
    : `<span class="statusCell"><span class="sr">${t.t('report.notExecuted')}</span></span>`;
  const hooks = scenario.hooks.length
    ? ` · ${t.t('report.hookCount', { count: scenario.hooks.length })}`
    : '';
  const attachments = scenario.attachments.length
    ? `<br>${t.t('report.attachmentCount', { count: scenario.attachments.length })}`
    : '';
  const source = scenarioSourceLabel(scenario);
  const flakyBadge = flaky
    ? `<span class="flakyBadge" aria-hidden="true">${escapeHtml(t.t('report.flakyBadge'))}</span> `
    : '';
  const changeBadge = baselineBadge(scenario.change, t);
  const linkAria =
    linkLabel === undefined
      ? ''
      : ` aria-label="${escapeHtml(`${scenarioLabel(scenario, t)} — ${linkLabel}`)}"`;
  return `${statusCell}<span class="thumbCell">${image ? `<img class="thumb" src="${escapeHtml(image.dataUri ?? '')}" alt="" loading="lazy">` : ''}</span><span class="scenarioMain"><${heading} class="scenarioName">${visibleName}</${heading}><span class="scenarioSub">${changeBadge}${flakyBadge}${t.t('report.stepCount', { count: scenario.steps.length })}${hooks}${rowTags ? ` ${rowTags}` : ''}${source ? `<span class="scenarioSource">${escapeHtml(source)}</span>` : ''}</span></span><span class="rowRight">${durationLabel(scenario.durationMs, t)}${attachments}</span>${linkLabel === undefined ? '<span class="chev" aria-hidden="true"></span>' : `<a class="scenarioLink" href="#incident"${linkAria}>${escapeHtml(linkLabel)}</a>`}`;
}

function skippedAttachmentNotice(
  scenario: ReportScenario,
  t: Translator,
): string {
  const entries = scenario.skippedAttachmentEntries ?? [];
  const count = Math.max(scenario.skippedAttachments ?? 0, entries.length);
  if (count <= 0) return '';
  const items = entries
    .map(
      (entry) =>
        `<li><code>${escapeHtml(entry.name)}</code> - ${escapeHtml(t.t(SKIP_REASON_KEYS[entry.reason]))}</li>`,
    )
    .join('');
  const list = items ? `<ul class="attachmentSkipList">${items}</ul>` : '';
  const remaining = count - entries.length;
  const more =
    entries.length > 0 && remaining > 0
      ? `<p class="attachmentSkipMore">${escapeHtml(t.t('report.attachmentSkipMore', { count: remaining }))}</p>`
      : '';
  return `<div class="attachmentWarning" role="note">${escapeHtml(t.t('report.attachmentSkipNotice', { count }))}${list}${more}</div>`;
}

function renderEarlierAttempts(
  scenario: ReportScenario,
  t: Translator,
  staticMode = false,
  openAttachments = false,
): string {
  const attempts = scenario.earlierAttempts ?? [];
  if (attempts.length === 0) return '';
  const total = scenario.earlierAttemptTotal ?? attempts.length;
  const summary = t.t('report.earlierAttempts', {
    // One branch renders the fully shown list; the other states the cap.
    count: attempts.length === total ? 1 : attempts.length,
    shown: attempts.length,
    total,
  });
  const items = attempts
    .map((attempt) => {
      const message = attempt.message
        ? `<pre class="earlierAttemptMessage">${escapeHtml(attempt.message)}</pre>`
        : '';
      const images = attempt.attachments
        .map((attachment) =>
          renderAttachment(
            attachment,
            t.t('report.earlierAttemptImage', { count: attempt.attempt }),
            t,
            staticMode,
            openAttachments,
          ),
        )
        .join('');
      return `<li><div class="earlierAttemptHead"><span>${escapeHtml(t.t('report.earlierAttempt', { count: attempt.attempt }))}</span><span class="statusText ${statusClass(attempt.status)}">${statusLabel(attempt.status, t)}</span><span>${durationLabel(attempt.durationMs, t)}</span></div>${message}${images}</li>`;
    })
    .join('');
  return `<details class="earlierAttempts"${staticMode ? ' open' : ''}><summary>${escapeHtml(summary)}</summary><ol class="earlierAttemptList">${items}</ol></details>`;
}

function scenarioBody({
  scenario,
  description,
  inlineItems,
  passedHooksGroup,
  earlierAttempts,
  extraAttachments,
  scenarioMeta,
  t,
  staticMode = false,
  detailClass = 'detailInline',
}: {
  scenario: ReportScenario;
  description: string;
  inlineItems: string;
  passedHooksGroup: string;
  earlierAttempts: string;
  extraAttachments: string;
  scenarioMeta: string;
  t: Translator;
  staticMode?: boolean;
  detailClass?: string;
}): string {
  const copyFailure =
    !staticMode && scenario.status === 'failed'
      ? `<button class="copyFailure" type="button" data-copy-failure>${t.t('report.copyFailure')}</button>`
      : '';
  const started = scenario.startedAt
    ? `<span>${t.t('report.startedMeta', { date: dateLabel(scenario.startedAt, t) })}</span>`
    : '';
  const rule = scenario.ruleName
    ? `<span>${t.t('report.ruleMeta', { name: escapeHtml(scenario.ruleName) })}</span>`
    : '';
  const attachmentNotice = skippedAttachmentNotice(scenario, t);
  const detailMeta = detailClass.split(/\s+/).includes('incidentCompact')
    ? ''
    : `<div class="detailMeta">${scenarioMeta}<span>${t.t('report.featureMeta', { name: escapeHtml(scenario.featureName) })}</span><span>${t.t((scenario.earlierAttempts?.length ?? 0) > 0 ? 'report.finalAttemptMeta' : 'report.attemptMeta', { count: scenario.attempt + 1 })}</span>${started}${rule}</div>`;
  return `<div class="${detailClass}">${description}<div class="stepsHead"><p class="detailLabel">${t.t('report.steps')}</p>${copyFailure}</div><ol class="steps" aria-label="${t.t('report.stepsAndHooks')}">${inlineItems}</ol>${passedHooksGroup}${earlierAttempts}${attachmentNotice}${extraAttachments}${detailMeta}</div>`;
}

export function renderScenarioDetail(
  scenario: ReportScenario,
  t: Translator,
  staticMode = false,
  grouped = false,
  openAttachments = false,
  detailClass = 'detailInline',
): string {
  const displayName = scenarioDisplayName(scenario, t);
  const passedHooks = scenario.hooks.filter((hook) => hook.status === 'passed');
  const inlineItems = [
    ...scenario.steps.map((step) => ({
      order: step.order,
      html: renderStep(step, displayName, t, staticMode, openAttachments),
    })),
    ...scenario.hooks
      .filter((hook) => hook.status !== 'passed')
      .map((hook) => ({
        order: hook.order,
        html: renderHook(
          hook,
          displayName,
          t,
          false,
          staticMode,
          openAttachments,
        ),
      })),
  ]
    .sort((a, b) => a.order - b.order)
    .map((item) => item.html)
    .join('');
  const passedHooksGroup = passedHooks.length
    ? `<details class="hookGroup"${staticMode ? ' open' : ''}><summary>${t.t('report.hookCount', { count: passedHooks.length })}</summary><ul class="hooks" aria-label="${t.t('report.passedHooks')}">${passedHooks.map((hook) => renderHook(hook, displayName, t, false, staticMode, openAttachments)).join('')}</ul></details>`
    : '';
  const description = grouped ? '' : renderDescription(scenario.description, t);
  const extraAttachments = scenario.extraAttachments.length
    ? `<div role="group" aria-label="${t.t('report.attachments')}"><p class="detailLabel">${t.t('report.attachments')}</p>${scenario.extraAttachments.map((attachment) => renderAttachment(attachment, displayName, t, staticMode, openAttachments)).join('')}</div>`
    : '';
  const scenarioMeta =
    grouped && scenario.outline
      ? `<span>${t.t('report.scenarioMeta', { name: escapeHtml(displayName) })}</span>`
      : '';
  return scenarioBody({
    scenario,
    description,
    inlineItems,
    passedHooksGroup,
    earlierAttempts: renderEarlierAttempts(
      scenario,
      t,
      staticMode,
      openAttachments,
    ),
    extraAttachments,
    scenarioMeta,
    t,
    staticMode,
    detailClass,
  });
}

function renderScenario(
  scenario: ReportScenario,
  featureIndex: number,
  scenarioIndex: number,
  t: Translator,
  grouped = false,
  inRule = false,
  staticMode = false,
  incidentId?: string,
): string {
  const outline = scenario.outline;
  const displayName = scenarioDisplayName(scenario, t);
  const example = grouped && outline ? outlineCoordinate(outline) : '';
  const heading = grouped ? 'h5' : inRule ? 'h4' : 'h3';
  const image = scenario.attachments.find(
    (attachment) => attachment.kind === 'image' && attachment.dataUri,
  );
  const open =
    staticMode ||
    (scenario.executed &&
      (scenario.status !== 'passed' || (!grouped && Boolean(image))));
  const screenReaderLabel =
    grouped && outline
      ? (() => {
          const parts = [
            displayName,
            t.t('report.outlineLabel', { outline: outline.name }),
          ];
          if (outline.examplesName) {
            parts.push(
              t.t('report.examplesLabel', { examples: outline.examplesName }),
            );
          }
          parts.push(t.t('report.exampleLabel', { example }));
          return `<span class="sr">${escapeHtml(parts.join(', '))}</span>`;
        })()
      : '';
  const visibleName = grouped
    ? `<span class="exampleNo" aria-hidden="true">${escapeHtml(example)}</span>${screenReaderLabel}`
    : escapeHtml(displayName);
  // Grouped rows keep their tags on the outline/examples sections; standalone
  // rows show only their own tags and never repeat inherited feature/rule tags.
  const rowTags = grouped ? '' : tagsMarkup(scenario.ownTags);
  const attributes = encodeScenario({
    ...(scenario.executed ? { status: scenario.status } : {}),
    // An empty name stays "" for the client's visible-title fallback; a
    // whitespace-only raw name is truthy, so emit the rendered localized name.
    name:
      scenario.name.trim() || scenario.name === ''
        ? scenario.name
        : displayName,
    uri: displayUri(scenario.uri),
    tags: scenario.tags,
    ...(grouped ? { example, examplesName: outline?.examplesName ?? '' } : {}),
    search: scenarioText(scenario, displayName),
  })
    .map(([name, value]) => `${name}="${escapeHtml(value)}"`)
    .join(' ');
  const changeAttribute = scenario.change
    ? ` data-change="${escapeHtml(scenario.change)}"`
    : '';
  const id = scenarioId(featureIndex, scenarioIndex);
  if (scenario.id === incidentId) {
    return `<div class="scenario" id="${id}" ${SCENARIO_ATTRIBUTE} ${attributes}${changeAttribute}><div class="scenarioButton scenarioRowLink">${scenarioSummary(scenario, heading, visibleName, image, rowTags, t, t.t('report.incidentShownAbove'))}</div></div>`;
  }
  return `<details class="scenario" id="${id}" ${SCENARIO_ATTRIBUTE} ${attributes}${changeAttribute} ${open ? 'open' : ''}><summary class="scenarioButton">${scenarioSummary(scenario, heading, visibleName, image, rowTags, t)}</summary>${renderScenarioDetail(scenario, t, staticMode, grouped)}</details>`;
}

function renderExamples(
  outline: ReportOutline,
  rows: ReportScenario[],
  featureIndex: number,
  idIndex: Map<string, number>,
  t: Translator,
  staticMode = false,
  incidentId?: string,
): string {
  const description = renderDescription(outline.examplesDescription, t);
  const title = outline.examplesName
    ? `<span class="kw">${escapeHtml(outline.examplesKeyword)}:</span> ${escapeHtml(outline.examplesName)}`
    : `<span class="kw">${escapeHtml(outline.examplesKeyword)}:</span>`;
  return `<section class="examples" data-examples data-search="${escapeHtml(outline.examplesDescription)}">${tagsMarkup(outline.examplesTags)}<h4 class="examplesTitle">${title}</h4>${description}<div class="exampleRows">${rows
    .map((scenario) =>
      renderScenario(
        scenario,
        featureIndex,
        idIndex.get(scenario.id) ?? 0,
        t,
        true,
        false,
        staticMode,
        incidentId,
      ),
    )
    .join('')}</div></section>`;
}

function renderOutline(
  outline: ReportOutline,
  rows: ReportScenario[],
  featureIndex: number,
  idIndex: Map<string, number>,
  t: Translator,
  staticMode = false,
  incidentId?: string,
): string {
  const blocks = new Map<
    string,
    { outline: ReportOutline; rows: ReportScenario[] }
  >();
  for (const row of rows) {
    if (!row.outline) continue;
    const block = blocks.get(row.outline.examplesId) ?? {
      outline: row.outline,
      rows: [],
    };
    block.rows.push(row);
    blocks.set(row.outline.examplesId, block);
  }
  const exampleBlocks = [...blocks.values()]
    .sort((a, b) => a.outline.examplesIndex - b.outline.examplesIndex)
    .map((block) =>
      renderExamples(
        block.outline,
        block.rows,
        featureIndex,
        idIndex,
        t,
        staticMode,
        incidentId,
      ),
    )
    .join('');
  const description = renderDescription(outline.description, t);
  return `<section class="outline" data-outline data-search="${escapeHtml(outline.description)}">${tagsMarkup(outline.tags)}<h3 class="outlineTitle"><span class="kw">${escapeHtml(outline.keyword)}:</span> ${escapeHtml(outline.name)}</h3>${description}${exampleBlocks}</section>`;
}

interface RenderItem {
  kind: 'scenario' | 'outline';
  status: ReportStatus;
  order: number;
  ruleId?: string;
  scenario?: ReportScenario;
  outline?: ReportOutline;
  rows?: ReportScenario[];
}

interface RuleBlock {
  kind: 'rule';
  status: ReportStatus;
  order: number;
  rule: ReportRule;
  items: RenderItem[];
}

function renderFeatureItem(
  item: RenderItem,
  featureIndex: number,
  idIndex: Map<string, number>,
  inRule: boolean,
  t: Translator,
  staticMode = false,
  incidentId?: string,
): string {
  if (item.kind === 'outline' && item.outline && item.rows) {
    return renderOutline(
      item.outline,
      item.rows,
      featureIndex,
      idIndex,
      t,
      staticMode,
      incidentId,
    );
  }
  if (item.scenario) {
    return renderScenario(
      item.scenario,
      featureIndex,
      idIndex.get(item.scenario.id) ?? 0,
      t,
      false,
      inRule,
      staticMode,
      incidentId,
    );
  }
  return '';
}

function renderRuleBlock(
  block: RuleBlock,
  featureIndex: number,
  idIndex: Map<string, number>,
  t: Translator,
  staticMode = false,
  incidentId?: string,
): string {
  const rule = block.rule;
  const name = rule.name ? ` ${escapeHtml(rule.name)}` : '';
  const description = renderDescription(rule.description, t);
  return `<section class="rule" data-rule data-search="${escapeHtml(ruleSearchText(rule))}"><h3 class="ruleTitle"><span class="kw">${escapeHtml(rule.keyword)}:</span>${name}</h3>${tagsMarkup(rule.tags, 'ruleTags')}${description}${backgroundMarkup(rule.backgrounds, t)}<div class="ruleRows">${block.items
    .map((item) =>
      renderFeatureItem(
        item,
        featureIndex,
        idIndex,
        true,
        t,
        staticMode,
        incidentId,
      ),
    )
    .join('')}</div></section>`;
}

function featureShape(
  feature: ReportFeature,
  scenarios: ReportScenario[],
  t: Translator,
): string {
  const executed = executedOnly(scenarios);
  const passed = executed.filter(
    (scenario) => scenario.status === 'passed',
  ).length;
  const attempted = executed.filter(
    (scenario) => scenario.status !== 'skipped',
  ).length;
  const attention = attentionCounts(executed, t);
  const counts =
    attempted === 0
      ? attention
        ? t.t('report.featureCountsZeroAttention', { passed, attention })
        : t.t('report.featureCountsZero', { passed })
      : attention
        ? t.t('report.featureCountsAttention', { passed, attempted, attention })
        : t.t('report.featureCounts', { passed, attempted });
  const source = feature.sourceFile
    ? `<span class="featureSource">${t.t('report.sourceFrom', { file: escapeHtml(feature.sourceFile) })}</span>`
    : '';
  const sourceLabel = featureSourceLabel(feature, t);
  const featureUri =
    sourceLabel && sourceLabel !== feature.name
      ? `<span class="featureUri">${escapeHtml(sourceLabel)}</span>`
      : '';
  return `<span class="featureShape"><span class="featureCounts">${counts}</span>${featureBar(scenarios)}${source}${featureUri}${tagsMarkup(feature.tags, 'featureTags')}</span>`;
}

function featureSummary(
  feature: ReportFeature,
  scenarios: ReportScenario[],
  t: Translator,
): string {
  return `<summary><span class="statusCell"><span class="statusText ${statusClass(feature.status)}">${statusLabel(feature.status, t)}</span></span><h2>${escapeHtml(feature.name)}</h2><span class="chev" aria-hidden="true"></span>${featureShape(feature, scenarios, t)}</summary>`;
}

export function renderFeature(
  { feature, scenarios }: OrderedFeature,
  featureIndex: number,
  t: Translator,
  staticMode = false,
  incidentId?: string,
): string {
  const executed = executedOnly(scenarios);
  const open =
    staticMode ||
    executed.length === 0 ||
    executed.some(
      (scenario) =>
        scenario.status !== 'passed' ||
        scenario.attachments.some((attachment) => attachment.kind === 'image'),
    );
  const description = renderDescription(feature.description, t);
  // Triage and row anchors share this severity order; grouping only changes
  // the display order, never the ids.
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
  const items: RenderItem[] = [];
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

  const featureItems: RenderItem[] = [];
  const ruleBlocks = new Map<
    string,
    { rule: ReportRule; items: RenderItem[]; order: number }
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
  const topItems: Array<RenderItem | RuleBlock> = [
    ...featureItems,
    ...[...ruleBlocks.values()].map((block): RuleBlock => ({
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
  const backgroundSearch = escapeHtml(
    feature.backgrounds.map(backgroundText).join(' '),
  );
  return `<details class="feature ${feature.status === 'failed' ? 'has-fail' : 'has-pass'}" id="${featureId(featureIndex)}" data-feature data-background-search="${backgroundSearch}" ${open ? 'open' : ''}>${featureSummary(feature, scenarios, t)}${description}${backgroundMarkup(feature.backgrounds, t)}<div class="rows">${topItems
    .map((item) =>
      item.kind === 'rule'
        ? renderRuleBlock(
            item,
            featureIndex,
            idIndex,
            t,
            staticMode,
            incidentId,
          )
        : renderFeatureItem(
            item,
            featureIndex,
            idIndex,
            false,
            t,
            staticMode,
            incidentId,
          ),
    )
    .join('')}</div></details>`;
}
