import { createClientFormatter } from './client-i18n.js';
import {
  DOM_IDS,
  FILTER_PRESET_ATTRIBUTE,
  FILTER_STATUS_ATTRIBUTE,
  SCENARIO_ATTRIBUTE,
  STATUS_ATTRIBUTE,
  decodeScenario,
  scenarioVisible,
} from './dom-contract.js';
import {
  UNEXECUTED_HIDE,
  compileTagExpression,
  isFailedOnlyState,
  normalizeQuery,
  parseUrlState,
  pruneFailedOnly,
  rememberHiddenOpen,
  rowsToOpen,
  serializeUrlState,
  type UrlState,
} from './search.js';

const HIDDEN_SELECTOR = '[hidden]';

// The report always embeds the active locale's client.* strings in an inert
// JSON block. No catalog or English fallback map enters this bundle.
const messages: Record<string, string> = (() => {
  const block = document.getElementById(DOM_IDS.i18nMessages);
  if (!block?.textContent) return {};
  try {
    return JSON.parse(block.textContent);
  } catch {
    return {};
  }
})();

const formatter = createClientFormatter(document.documentElement.lang);

function translate(
  key: string,
  params: Record<string, string | number> = {},
): string {
  return formatter.format(messages[key] ?? key, params);
}

const views = [...document.querySelectorAll<HTMLElement>('[data-view]')];

function showView(name: string | null): void {
  for (const button of views) {
    const active = button.getAttribute('data-view') === name;
    button.tabIndex = active ? 0 : -1;
    button.setAttribute('aria-selected', active ? 'true' : 'false');
    const panel = document.getElementById(
      button.getAttribute('aria-controls') ?? '',
    );
    if (panel) panel.hidden = !active;
  }
  window.scrollTo(0, 0);
}

for (const button of views) {
  button.addEventListener('click', () => {
    showView(button.getAttribute('data-view'));
  });
}

const tablist = document.querySelector<HTMLElement>('[role="tablist"]');
tablist?.addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the assertion erases at build time and the bundle is pinned
  const index = views.indexOf(document.activeElement as HTMLElement);
  if (index < 0) return;
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? views.length - 1
        : (index + (event.key === 'ArrowRight' ? 1 : -1) + views.length) %
          views.length;
  views[next]?.focus();
  showView(views[next]?.getAttribute('data-view') ?? null);
});

const state = { query: '', hidden: new Set<string>(), tag: '' };
let searchOpened: HTMLDetailsElement[] = [];
let searchOpenedHooks: HTMLDetailsElement[] = [];
const hiddenOpen = new WeakMap<HTMLDetailsElement, boolean>();
const scenarioRows = [
  ...document.querySelectorAll<HTMLElement>(`[${SCENARIO_ATTRIBUTE}]`),
];
const scenarios = scenarioRows.filter(
  (row): row is HTMLDetailsElement => row.tagName === 'DETAILS',
);
const highlightTargets = [
  ...scenarioRows,
  ...document.querySelectorAll<HTMLElement>(
    '.outlineTitle, .examplesTitle, .ruleTitle, .backgroundTitle',
  ),
];
const features = [
  ...document.querySelectorAll<HTMLDetailsElement>('[data-feature]'),
];
interface RowGroup {
  group: HTMLElement;
  rows: HTMLDetailsElement[];
}
const exampleGroups: RowGroup[] = [
  ...document.querySelectorAll<HTMLElement>('[data-examples]'),
].map((group) => ({
  group,
  rows: [
    ...group.querySelectorAll<HTMLDetailsElement>(`[${SCENARIO_ATTRIBUTE}]`),
  ],
}));
const outlineGroups: RowGroup[] = [
  ...document.querySelectorAll<HTMLElement>('[data-outline]'),
].map((group) => ({
  group,
  rows: [
    ...group.querySelectorAll<HTMLDetailsElement>(`[${SCENARIO_ATTRIBUTE}]`),
  ],
}));
const ruleGroups: RowGroup[] = [
  ...document.querySelectorAll<HTMLElement>('[data-rule]'),
].map((group) => ({
  group,
  rows: [
    ...group.querySelectorAll<HTMLDetailsElement>(`[${SCENARIO_ATTRIBUTE}]`),
  ],
}));
const live = document.getElementById(DOM_IDS.live);
const searchNote = document.getElementById(DOM_IDS.searchNote)!;
const triage = document.querySelector<HTMLDetailsElement>('[data-triage]');
const sources = document.querySelector<HTMLElement>('[data-sources]');
const slowest = document
  .getElementById('slowest-heading')
  ?.closest<HTMLElement>('section');
const incidentPanel = document.getElementById('incident');
const incidentToggle = incidentPanel?.querySelector<HTMLButtonElement>(
  'button[aria-expanded]',
);
const incidentDetail = document.getElementById(
  incidentToggle?.getAttribute('aria-controls') ?? '',
);
let incidentCollapsed = false;

function setIncidentCollapsed(collapsed: boolean): void {
  incidentCollapsed = collapsed;
  if (!incidentToggle || !incidentDetail) return;
  incidentToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  incidentToggle.textContent = translate(
    collapsed ? 'client.incidentToggleExpand' : 'client.incidentToggleCollapse',
  );
  incidentDetail.hidden = collapsed;
}

function expandIncident(): void {
  if (incidentCollapsed && incidentPanel && !incidentPanel.hidden) {
    setIncidentCollapsed(false);
  }
}

if (incidentToggle && incidentDetail) {
  incidentToggle.hidden = false;
  incidentToggle.addEventListener('click', () => {
    setIncidentCollapsed(!incidentCollapsed);
    incidentToggle.focus();
  });
}

function groupSearch(scenario: HTMLElement): string {
  const outline = scenario.closest<HTMLElement>('[data-outline]');
  const examples = scenario.closest<HTMLElement>('[data-examples]');
  const rule = scenario.closest<HTMLElement>('[data-rule]');
  const feature = scenario.closest<HTMLElement>('[data-feature]');
  return (
    (outline ? ` ${outline.getAttribute('data-search') ?? ''}` : '') +
    (examples ? ` ${examples.getAttribute('data-search') ?? ''}` : '') +
    (rule ? ` ${rule.getAttribute('data-search') ?? ''}` : '') +
    (feature ? ` ${feature.getAttribute('data-background-search') ?? ''}` : '')
  );
}

function hideEmptyGroups(groups: RowGroup[]): void {
  for (const entry of groups) {
    entry.group.hidden = !entry.rows.some((row) => !row.hidden);
  }
}

function openFeatures(): void {
  for (const feature of features) feature.open = true;
}

function apply(): void {
  const query = state.query;
  const tag = state.tag;
  const expression = compileTagExpression(state.query);
  let visible = 0;
  for (const row of scenarioRows) {
    const match = scenarioVisible(decodeScenario(row), {
      query,
      tag,
      hidden: state.hidden,
      ...(expression ? { expression } : {}),
      groupSearch: groupSearch(row),
    });
    const scenario =
      row.tagName === 'DETAILS'
        ? // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the assertion erases at build time and the bundle is pinned
          (row as HTMLDetailsElement)
        : null;
    if (!match) {
      if (scenario) {
        if (!row.hidden) {
          hiddenOpen.set(
            scenario,
            rememberHiddenOpen(scenario.open, searchOpened.includes(scenario)),
          );
        }
        scenario.open = false;
      }
    } else if (scenario && row.hidden && hiddenOpen.has(scenario)) {
      scenario.open = hiddenOpen.get(scenario) ?? false;
      hiddenOpen.delete(scenario);
    }
    row.hidden = !match;
    if (match) visible += 1;
  }
  // Triage also links #incident, so scope the lookup to the incident row.
  const incidentRow = document
    .querySelector(`[${SCENARIO_ATTRIBUTE}] a[href="#incident"]`)
    ?.closest<HTMLElement>(`[${SCENARIO_ATTRIBUTE}]`);
  if (incidentRow && incidentPanel) incidentPanel.hidden = incidentRow.hidden;
  const filtered = Boolean(query || tag || state.hidden.size);
  for (const feature of features) {
    const any = [
      ...feature.querySelectorAll<HTMLDetailsElement>(
        `[${SCENARIO_ATTRIBUTE}]`,
      ),
    ].some((child) => !child.hidden);
    feature.hidden = !any;
    if (any && filtered) feature.open = true;
  }
  hideEmptyGroups(exampleGroups);
  hideEmptyGroups(outlineGroups);
  hideEmptyGroups(ruleGroups);
  for (const scenario of searchOpened) scenario.open = false;
  searchOpened = [];
  for (const group of searchOpenedHooks) group.open = false;
  searchOpenedHooks = [];
  const toOpen = query
    ? rowsToOpen(
        scenarios.map((scenario) => ({
          visible: !scenario.hidden,
          open: scenario.open,
        })),
      )
    : [];
  for (const index of toOpen) {
    const scenario = scenarios[index];
    if (!scenario) continue;
    scenario.open = true;
    searchOpened.push(scenario);
  }
  if (query) {
    for (const scenario of scenarios) {
      if (scenario.hidden || !scenario.open) continue;
      for (const group of scenario.querySelectorAll<HTMLDetailsElement>(
        'details.hookGroup',
      )) {
        if (!group.open) {
          group.open = true;
          searchOpenedHooks.push(group);
        }
      }
    }
  }
  syncLive(visible);
  syncSearchNote();
  const empty = document.getElementById(DOM_IDS.emptyResults);
  if (empty) {
    empty.hidden = visible !== 0;
    if (visible === 0) {
      empty.textContent = presetActive()
        ? translate('client.emptyPreset')
        : translate('client.empty');
    }
  }
  for (const panel of [triage, sources, slowest]) {
    if (panel) panel.hidden = filtered;
  }
  highlightSearch();
}

function syncSearchNote(): void {
  let open = 0;
  let closed = 0;
  let visible = 0;
  for (const row of scenarioRows) {
    if (row.hidden) continue;
    visible++;
    if (row.tagName !== 'DETAILS') continue;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the assertion erases at build time and the bundle is pinned
    if ((row as HTMLDetailsElement).open) open++;
    else closed++;
  }
  const show = state.query && closed;
  searchNote.hidden = !show;
  searchNote.textContent = show
    ? translate('client.searchNote', { expanded: open, visible })
    : '';
}

function syncLive(visible: number): void {
  if (live) {
    live.textContent = translate('client.visibleCount', {
      visible,
      total: scenarioRows.length,
    });
  }
}

function clearHighlights(): void {
  if (typeof CSS === 'undefined' || !CSS.highlights) return;
  CSS.highlights.delete('tolkira-search');
}

function escapeRegex(value: string): string {
  // oxlint-disable-next-line unicorn/prefer-string-replace-all -- the embedded client bundle is pinned to the report bytes
  return value.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
}

function highlightSearch(): void {
  if (
    typeof CSS === 'undefined' ||
    !CSS.highlights ||
    typeof Highlight === 'undefined'
  ) {
    return;
  }
  const needle = state.query;
  if (needle.length < 2) {
    clearHighlights();
    return;
  }
  try {
    const pattern = new RegExp(escapeRegex(needle), 'gi');
    const ranges: Range[] = [];
    for (const target of highlightTargets) {
      if (
        target.hidden ||
        target.closest(HIDDEN_SELECTOR) ||
        ranges.length >= 200
      ) {
        continue;
      }
      if (
        target.tagName === 'DETAILS' &&
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the assertion erases at build time and the bundle is pinned
        !(target as HTMLDetailsElement).open
      ) {
        continue;
      }
      const walker = document.createTreeWalker(
        target,
        NodeFilter.SHOW_TEXT,
        null,
      );
      let node: Node | null;
      while (ranges.length < 200 && (node = walker.nextNode())) {
        const value = node.nodeValue;
        if (!value) continue;
        const parent = node.parentElement;
        if (
          parent &&
          (parent.tagName === 'SCRIPT' || parent.tagName === 'STYLE')
        ) {
          continue;
        }
        pattern.lastIndex = 0;
        let match: RegExpExecArray | null;
        while (ranges.length < 200 && (match = pattern.exec(value)) !== null) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          ranges.push(range);
          if (match[0].length === 0) pattern.lastIndex += 1;
        }
      }
    }
    clearHighlights();
    if (ranges.length) {
      CSS.highlights.set('tolkira-search', new Highlight(...ranges));
    }
  } catch {
    clearHighlights();
  }
}

const search = document.querySelector<HTMLInputElement>('input[data-search]');
const tagFilter =
  document.querySelector<HTMLSelectElement>('[data-tag-filter]');
const statusButtons = [
  ...document.querySelectorAll<HTMLButtonElement>(
    `button.filter[${FILTER_STATUS_ATTRIBUTE}]`,
  ),
];
const presentStatuses = statusButtons.map(
  (button) => button.getAttribute(FILTER_STATUS_ATTRIBUTE) ?? '',
);
const presetButton = document.querySelector<HTMLButtonElement>(
  `button[${FILTER_PRESET_ATTRIBUTE}]`,
);

function presetActive(): boolean {
  return isFailedOnlyState([...state.hidden], presentStatuses);
}

function syncFilterUi(): void {
  for (const button of statusButtons) {
    button.setAttribute(
      'aria-pressed',
      state.hidden.has(button.getAttribute(FILTER_STATUS_ATTRIBUTE) ?? '')
        ? 'false'
        : 'true',
    );
  }
  presetButton?.setAttribute('aria-pressed', presetActive() ? 'true' : 'false');
}

function syncUrl(): void {
  if (tagFilter) tagFilter.title = state.tag;
  try {
    history.replaceState?.(
      null,
      '',
      serializeUrlState(location.href, {
        query: state.query,
        hidden: [...state.hidden],
        tag: state.tag,
      }),
    );
  } catch {}
}

function clearAllFilters(): void {
  state.query = '';
  state.hidden.clear();
  state.tag = '';
  if (search) search.value = '';
  if (tagFilter) tagFilter.value = '';
  syncFilterUi();
  const cs = document.querySelector<HTMLSelectElement>(
    'select[data-change-filter]',
  );
  if (cs) {
    cs.value = 'all';
    cs.dispatchEvent(new Event('change'));
  }
  if (!search || !cs) {
    apply();
    syncUrl();
  }
}

function restoreUrlState(): void {
  const knownStatuses = [...presentStatuses, UNEXECUTED_HIDE];
  const knownTags = tagFilter
    ? [...tagFilter.options].map((option) => option.value).filter(Boolean)
    : [];
  let parsed: UrlState;
  try {
    parsed = parseUrlState(location.search, knownStatuses, knownTags);
  } catch {
    return;
  }
  state.query = parsed.query;
  if (search) search.value = parsed.query;
  const hidden = pruneFailedOnly(parsed.hidden, presentStatuses);
  for (const status of hidden) {
    state.hidden.add(status);
  }
  syncFilterUi();
  if (parsed.tag && tagFilter) state.tag = tagFilter.value = parsed.tag;
  if (state.query || state.hidden.size || state.tag) apply();
  else {
    const raw = new URLSearchParams(location.search).get('query');
    if (raw && !normalizeQuery(raw)) openFeatures();
  }
  syncUrl();
}

search?.addEventListener('input', () => {
  state.query = normalizeQuery(search.value);
  apply();
  if (!state.query && search.value) openFeatures();
  syncUrl();
});
tagFilter?.addEventListener('change', () => {
  state.tag = tagFilter.value;
  apply();
  syncUrl();
});
for (const button of statusButtons) {
  button.addEventListener('click', () => {
    const status = button.getAttribute(FILTER_STATUS_ATTRIBUTE) ?? '';
    state.hidden.delete(UNEXECUTED_HIDE);
    const active = button.getAttribute('aria-pressed') !== 'false';
    if (active) state.hidden.add(status);
    else state.hidden.delete(status);
    syncFilterUi();
    apply();
    syncUrl();
  });
}
presetButton?.addEventListener('click', () => {
  const active = presetActive();
  state.hidden.clear();
  if (!active) {
    for (const status of presentStatuses) {
      if (status !== 'failed') state.hidden.add(status);
    }
    state.hidden.add(UNEXECUTED_HIDE);
  }
  syncFilterUi();
  apply();
  syncUrl();
});
for (const button of document.querySelectorAll<HTMLButtonElement>(
  '[data-expand]',
)) {
  // oxlint-disable-next-line eslint/no-loop-func -- the embedded client bundle is pinned to the report bytes
  button.addEventListener('click', () => {
    const open = button.getAttribute('data-expand') === 'all';
    // Revealing every scenario may need its feature open; collapsing leaves
    // the feature groups alone so the incident row link stays visible.
    if (open) {
      for (const feature of features) if (!feature.hidden) feature.open = true;
    }
    for (const scenario of scenarios) {
      if (scenario.hidden || scenario.closest(HIDDEN_SELECTOR)) continue;
      if (
        open &&
        state.query &&
        !scenario.open &&
        !searchOpened.includes(scenario)
      ) {
        searchOpened.push(scenario);
      }
      scenario.open = open;
    }
    syncSearchNote();
  });
}

const copyLive = document.getElementById(DOM_IDS.copyLive);

function legacyCopy(text: string): boolean {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the assertion erases at build time and the bundle is pinned
  const active = document.activeElement as HTMLElement | null;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.top = '-1000px';
  document.body.appendChild(field);
  let ok: boolean;
  try {
    field.select();
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  } finally {
    field.remove();
    active?.focus();
  }
  return ok;
}

function writeClipboard(text: string, done: (ok: boolean) => void): void {
  let settled = false;
  function finish(ok: boolean): void {
    if (settled) return;
    settled = true;
    done(ok);
  }
  function fallback(): void {
    finish(legacyCopy(text));
  }
  if (
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      navigator.clipboard.writeText(text).then(() => finish(true), fallback);
    } catch {
      fallback();
    }
  } else {
    fallback();
  }
}

function failureText(button: HTMLElement): string {
  const scope = button.closest<HTMLElement>('[data-copy-scope]');
  const scenario = button.closest<HTMLDetailsElement>(
    `[${SCENARIO_ATTRIBUTE}]`,
  );
  const root = scope ?? scenario;
  if (!root) return '';
  const facts: {
    name: string;
    uri: string;
    example?: string;
    examplesName?: string;
  } = scope
    ? (() => {
        const example = scope.getAttribute('data-copy-example') ?? undefined;
        const examplesName =
          scope.getAttribute('data-copy-examples-name') ?? '';
        return {
          name: scope.getAttribute('data-copy-scenario') ?? '',
          uri: scope.getAttribute('data-copy-uri') ?? '',
          ...(example === undefined ? {} : { example }),
          ...(examplesName ? { examplesName } : {}),
        };
      })()
    : decodeScenario(root);
  const featureTitle = scope
    ? scope.getAttribute('data-copy-feature')
    : scenario?.closest<HTMLElement>('[data-feature]')?.querySelector('h2')
        ?.textContent;
  const scenarioTitle = root.querySelector('.scenarioName, .incidentScenario');
  const scenarioName = facts.name || scenarioTitle?.textContent || '';
  const step = root.querySelector<HTMLElement>(
    `.step[${STATUS_ATTRIBUTE}="failed"]`,
  );
  const hook = !step
    ? root.querySelector<HTMLElement>(`.hook[${STATUS_ATTRIBUTE}="failed"]`)
    : null;
  const keyword = step?.querySelector('.kw')?.textContent?.trim() ?? '';
  const text = step?.querySelector('.stepText')?.textContent ?? '';
  const error =
    step?.querySelector('.error') ?? hook?.querySelector('.error') ?? null;
  const stepLabel = hook
    ? (hook.querySelector('.hookLabel')?.textContent?.trim() ?? 'Hook')
    : `${keyword} ${text.trim()}`.trim();
  const stepKind = hook
    ? `${translate('client.clipboardHook')} `
    : `${translate('client.clipboardStep')} `;
  const lines = [
    `${translate('client.clipboardFeature')} ${featureTitle ?? ''}`,
    `${translate('client.clipboardScenario')} ${scenarioName}`,
  ];
  if (facts.example) {
    lines.push(
      `${translate('client.clipboardExample')} ${facts.example}${
        facts.examplesName ? ` (${facts.examplesName})` : ''
      }`,
    );
  }
  lines.push(
    `${translate('client.clipboardUri')} ${facts.uri}`,
    stepKind + stepLabel,
  );
  if (error?.textContent?.trim()) {
    lines.push(
      `${translate('client.clipboardError')}\n${error.textContent.trim()}`,
    );
  }
  return lines.join('\n');
}

function setupCopyButton(
  button: HTMLButtonElement,
  label: string,
  textFor: (button: HTMLButtonElement) => string,
  copiedMessage: string,
  failedMessage: string,
): void {
  let labelTimer: ReturnType<typeof setTimeout> | null = null;
  button.addEventListener('click', () => {
    button.focus();
    writeClipboard(textFor(button), (ok) => {
      if (labelTimer) clearTimeout(labelTimer);
      button.textContent = ok
        ? translate('client.copied')
        : translate('client.copyFailed');
      if (copyLive) {
        copyLive.textContent = ok ? copiedMessage : failedMessage;
      }
      labelTimer = setTimeout(() => {
        button.textContent = label;
        if (copyLive) copyLive.textContent = '';
      }, 2000);
    });
  });
}

for (const button of document.querySelectorAll<HTMLButtonElement>(
  '[data-copy-failure]',
)) {
  setupCopyButton(
    button,
    translate('client.copyFailure'),
    failureText,
    translate('client.copyFailureDone'),
    translate('client.copyFailureFailed'),
  );
}
for (const button of document.querySelectorAll<HTMLButtonElement>(
  '[data-copy-log]',
)) {
  button.hidden = false;
  setupCopyButton(
    button,
    translate('client.copyLog'),
    (target) => {
      const details = target.closest('.logBox');
      const pre = details?.querySelector('pre');
      return pre?.textContent ?? '';
    },
    translate('client.logCopied'),
    translate('client.logCopyFailed'),
  );
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the assertion erases at build time and the bundle is pinned
const lightbox = document.getElementById(
  DOM_IDS.lightbox,
) as HTMLDialogElement | null;
if (lightbox) {
  const dialog = lightbox;
  const lightboxImage = dialog.querySelector<HTMLImageElement>('img');
  const closeLightbox = dialog.querySelector<HTMLButtonElement>(
    '[data-lightbox-close]',
  );
  let lightboxTrigger: HTMLElement | null = null;
  let previousOverflow = '';
  // oxlint-disable-next-line eslint/no-inner-declarations -- the embedded client bundle is pinned to the report bytes
  function closeDialog(): void {
    if (typeof dialog.close === 'function') dialog.close();
    else {
      dialog.removeAttribute('open');
      restoreLightbox();
    }
  }
  // oxlint-disable-next-line eslint/no-inner-declarations -- the embedded client bundle is pinned to the report bytes
  function restoreLightbox(): void {
    document.documentElement.style.overflow = previousOverflow;
    lightboxTrigger?.focus();
    lightboxTrigger = null;
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    '.shotButton',
  )) {
    // oxlint-disable-next-line eslint/no-loop-func -- the embedded client bundle is pinned to the report bytes
    button.addEventListener('click', () => {
      const image = button.querySelector<HTMLImageElement>('img');
      if (!image || !lightboxImage) return;
      lightboxImage.src = image.src;
      lightboxImage.alt = image.alt;
      lightboxTrigger = button;
      previousOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    });
  }
  closeLightbox?.addEventListener('click', closeDialog);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog();
  });
  dialog.addEventListener('close', restoreLightbox);
}

// The fixed CSS reserve cannot follow a wrapped sticky bar across font stacks;
// measure the real bar so an anchored target always lands below it.
function syncScrollPadding(): void {
  const bar = document.querySelector<HTMLElement>('.topbar');
  if (!bar) return;
  document.documentElement.style.scrollPaddingTop = `${
    Math.ceil(bar.getBoundingClientRect().height) + 8
  }px`;
}

let scrollTimer: ReturnType<typeof setTimeout> | undefined;

function revealHash(): void {
  clearTimeout(scrollTimer);
  if (!location.hash) return;
  let id = '';
  try {
    id = decodeURIComponent(location.hash.slice(1));
  } catch {
    return;
  }
  const target = document.getElementById(id);
  if (!target || target.closest('[role=tabpanel][hidden]')) return;
  if (target.closest(HIDDEN_SELECTOR)) {
    if (target.hasAttribute(SCENARIO_ATTRIBUTE)) clearAllFilters();
    if (target.closest(HIDDEN_SELECTOR)) return;
  }
  if (target.id === 'incident') expandIncident();
  let node: HTMLElement | null = target;
  while (node) {
    if (node.tagName === 'DETAILS') {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the assertion erases at build time and the bundle is pinned
      (node as HTMLDetailsElement).open = true;
    }
    node = node.parentElement;
  }
  let focusTarget: HTMLElement | null =
    target.tagName === 'DETAILS'
      ? target.querySelector<HTMLElement>('summary')
      : target;
  let scrollTarget: HTMLElement | null = target;
  if (target.tagName !== 'DETAILS' && target.hasAttribute(SCENARIO_ATTRIBUTE)) {
    if (incidentPanel && !incidentPanel.hidden) {
      expandIncident();
      focusTarget = scrollTarget = incidentPanel;
      // WebKit re-runs the URL fragment scroll after load; keep the panel in view.
      scrollTimer = setTimeout(() => scrollTarget?.scrollIntoView());
    } else {
      focusTarget = scrollTarget = null;
    }
  }
  if (focusTarget) {
    try {
      focusTarget.focus({ preventScroll: true });
    } catch {
      focusTarget.focus();
    }
  }
  syncScrollPadding();
  scrollTarget?.scrollIntoView();
  syncSearchNote();
}

const compact = window.matchMedia('(max-width: 560px)');
function syncCompact(): void {
  if (triage) triage.open = !compact.matches;
}
if (compact.addEventListener) compact.addEventListener('change', syncCompact);
syncCompact();
document.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.closest('summary')) setTimeout(syncSearchNote);
  const link = target.closest('a[href="#incident"]');
  if (!link || link.closest(HIDDEN_SELECTOR) || incidentPanel?.hidden) return;
  expandIncident();
});
window.addEventListener('hashchange', revealHash);
restoreUrlState();
showView('report');
syncScrollPadding();
if (document.readyState === 'complete') revealHash();
else window.addEventListener('load', revealHash);
