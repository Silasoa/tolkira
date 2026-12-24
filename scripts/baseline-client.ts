// Conditional baseline change filter. Bundled into BASELINE_SCRIPT by
// scripts/build-search.mjs and embedded only for a non-static report with a
// baseline.
//
// Ordering dependency: chunks.ts embeds CLIENT_SCRIPT before BASELINE_SCRIPT.
// The shared client applies search/status/tag filters on the event target;
// listening on document in the bubble phase lets this script overlay the change
// filter after that state without depending on handler registration order.
import { createClientFormatter } from '../src/render/client-i18n.js';
import {
  DOM_IDS,
  FILTER_PRESET_ATTRIBUTE,
  FILTER_STATUS_ATTRIBUTE,
  SCENARIO_ATTRIBUTE,
} from '../src/render/dom-contract.js';

const select = document.querySelector<HTMLSelectElement>(
  'select[data-change-filter]',
);
if (select) {
  const scenarios = [
    ...document.querySelectorAll<HTMLElement>(`[${SCENARIO_ATTRIBUTE}]`),
  ];
  const groups = [
    ...document.querySelectorAll<HTMLElement>(
      '[data-feature], [data-rule], [data-outline], [data-examples]',
    ),
  ].map((group) => ({
    group,
    rows: [...group.querySelectorAll<HTMLElement>(`[${SCENARIO_ATTRIBUTE}]`)],
  }));
  const search = document.querySelector<HTMLInputElement>('input[data-search]');
  const live = document.getElementById(DOM_IDS.live);
  const searchNote = document.getElementById(DOM_IDS.searchNote);
  const empty = document.getElementById(DOM_IDS.emptyResults);
  const triage = document.querySelector<HTMLElement>('[data-triage]');
  const sources = document.querySelector<HTMLElement>('[data-sources]');
  const incidentPanel = document.getElementById('incident');
  const incidentRow = document
    .querySelector(`[${SCENARIO_ATTRIBUTE}] a[href="#incident"]`)
    ?.closest<HTMLElement>(`[${SCENARIO_ATTRIBUTE}]`);
  const slowest = document
    .getElementById('slowest-heading')
    ?.closest<HTMLElement>('section');
  const presetButton = document.querySelector<HTMLButtonElement>(
    `button[${FILTER_PRESET_ATTRIBUTE}]`,
  );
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
  const translate = (
    key: string,
    params: Record<string, string | number> = {},
  ): string => formatter.format(messages[key] ?? key, params);

  const CHANGED = new Set(['new-failure', 'fixed', 'still-failing', 'added']);
  let change = 'all';

  const parseChange = (value: string | null): string =>
    value === 'new-failure' || value === 'fixed' || value === 'changed'
      ? value
      : 'all';

  const matches = (scenario: HTMLElement): boolean => {
    const value = scenario.getAttribute('data-change');
    if (change === 'changed') {
      return value !== null && CHANGED.has(value);
    }
    return value === change;
  };

  const syncUrl = (): void => {
    try {
      const url = new URL(location.href);
      if (change === 'all') url.searchParams.delete('change');
      else url.searchParams.set('change', change);
      if (typeof history.replaceState === 'function') {
        history.replaceState(null, '', url.href);
      }
    } catch {}
  };

  const apply = (): void => {
    if (change === 'all') return;
    let visible = 0;
    for (const scenario of scenarios) {
      if (!matches(scenario)) scenario.hidden = true;
      if (!scenario.hidden) visible += 1;
    }
    for (const entry of groups) {
      const any = entry.rows.some((row) => !row.hidden);
      entry.group.hidden = !any;
      if (any && entry.group.hasAttribute('data-feature')) {
        entry.group.setAttribute('open', '');
      }
    }
    if (triage) triage.hidden = true;
    if (sources) sources.hidden = true;
    if (searchNote) {
      searchNote.hidden = true;
      searchNote.textContent = '';
    }
    if (live) {
      live.textContent = translate('client.visibleCount', {
        visible,
        total: scenarios.length,
      });
    }
    if (empty) {
      empty.hidden = visible !== 0;
      if (visible === 0) {
        empty.textContent = translate(
          presetButton?.getAttribute('aria-pressed') === 'true'
            ? 'client.emptyPreset'
            : 'client.empty',
        );
      }
    }
    if (incidentRow && incidentPanel) incidentPanel.hidden = incidentRow.hidden;
    if (slowest) slowest.hidden = true;
  };

  const raw = new URLSearchParams(location.search).get('change');
  change = parseChange(raw);
  if (raw !== null) {
    if (change === 'all') {
      syncUrl();
    } else {
      select.value = change;
      apply();
    }
  }

  // Bubble phase runs after the shared client's target handlers.
  document.addEventListener('input', (event) => {
    if (event.target !== select) apply();
  });
  document.addEventListener('change', (event) => {
    if (event.target !== select) apply();
  });
  document.addEventListener('click', (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest(
        `button[${FILTER_STATUS_ATTRIBUTE}], button[${FILTER_PRESET_ATTRIBUTE}]`,
      )
    ) {
      apply();
    }
  });
  select.addEventListener('change', () => {
    change = parseChange(select.value);
    if (search) {
      // Re-apply the shared filters first; its input handler runs on search,
      // then the bubble listener overlays the new change filter.
      search.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (change !== 'all') {
      apply();
    }
    syncUrl();
  });
}
