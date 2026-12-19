// Conditional baseline change filter. Bundled into BASELINE_SCRIPT by
// scripts/build-search.mjs and embedded only when a baseline is supplied.
(() => {
  const select = document.querySelector('select[data-change-filter]');
  if (!select) return;
  const scenarios = [...document.querySelectorAll('[data-scenario]')];
  const groups = [
    ...document.querySelectorAll(
      '[data-feature], [data-rule], [data-outline], [data-examples]',
    ),
  ];
  const search = document.querySelector('input[data-search]');
  const tagFilter = document.querySelector('[data-tag-filter]');
  const live = document.getElementById('tolkira-live');
  const empty = document.getElementById('empty-results');
  const presetButton = document.querySelector('button[data-filter-preset]');
  const messages = (() => {
    try {
      const block = document.getElementById('tolkira-messages');
      return block && block.textContent ? JSON.parse(block.textContent) : {};
    } catch {
      return {};
    }
  })();
  const lang = document.documentElement.lang || 'en';
  const numberFormat =
    (lang.split('-')[0] || '').toLowerCase() === 'en'
      ? null
      : new Intl.NumberFormat(lang);
  const number = (value) =>
    numberFormat ? numberFormat.format(value) : String(value);
  const pluralRules = new Intl.PluralRules(lang);

  function translate(key, params = {}) {
    const template = messages[key] ?? key;
    const withPlurals = template.replaceAll(
      /\{([A-Za-z_]\w*), plural, ((?:[A-Za-z]+\s*\{(?:[^{}]|\{[^{}]*\})*\}\s*)+)\}/g,
      (_match, name, body) => {
        const raw = Number(Object.hasOwn(params, name) ? params[name] : 0);
        const value = Number.isFinite(raw) ? raw : 0;
        const branches = {};
        for (const branch of body.matchAll(
          /([A-Za-z]+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g,
        )) {
          branches[branch[1]] = branch[2];
        }
        const active =
          branches[pluralRules.select(value)] ?? branches.other ?? '';
        return active.replaceAll('#', number(value));
      },
    );
    return withPlurals.replaceAll(/\{([A-Za-z_]\w*)\}/g, (_match, name) => {
      if (!Object.hasOwn(params, name)) return '';
      const value = params[name];
      return typeof value === 'number' ? number(value) : String(value ?? '');
    });
  }

  const changedValues = new Set([
    'new-failure',
    'fixed',
    'still-failing',
    'added',
  ]);
  let change = 'all';

  function matches(scenario) {
    if (change === 'all') return true;
    const value = scenario.getAttribute('data-change');
    if (change === 'changed') {
      return value !== null && changedValues.has(value);
    }
    return value === change;
  }

  function apply() {
    for (const scenario of scenarios) {
      if (!matches(scenario)) scenario.hidden = true;
    }
    for (const group of groups) {
      group.hidden = ![...group.querySelectorAll('[data-scenario]')].some(
        (scenario) => !scenario.hidden,
      );
    }
    let visible = 0;
    for (const scenario of scenarios) if (!scenario.hidden) visible += 1;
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
  }

  function syncUrl() {
    try {
      const url = new URL(location.href);
      if (change === 'all') url.searchParams.delete('change');
      else url.searchParams.set('change', change);
      if (typeof history.replaceState === 'function') {
        history.replaceState(null, '', url.href);
      }
    } catch {}
  }

  const raw = new URLSearchParams(location.search).get('change');
  if (raw === 'new-failure' || raw === 'fixed' || raw === 'changed') {
    change = raw;
    select.value = raw;
    apply();
  } else if (raw !== null) {
    try {
      const url = new URL(location.href);
      url.searchParams.delete('change');
      if (typeof history.replaceState === 'function') {
        history.replaceState(null, '', url.href);
      }
    } catch {}
  }

  if (search) search.addEventListener('input', apply);
  tagFilter?.addEventListener('change', apply);
  for (const button of document.querySelectorAll(
    'button[data-filter-status], button[data-filter-preset]',
  )) {
    button.addEventListener('click', apply);
  }
  select.addEventListener('change', () => {
    const value = select.value;
    change =
      value === 'new-failure' || value === 'fixed' || value === 'changed'
        ? value
        : 'all';
    if (search) search.dispatchEvent(new Event('input', { bubbles: true }));
    else apply();
    syncUrl();
  });
})();
