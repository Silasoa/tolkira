import type {
  ReportHook,
  ReportModel,
  ReportRunHook,
  ReportStep,
} from '../report/model.js';
import { displayUri } from '../summary.js';
import { renderAttachment } from './attachments.js';
import { escapeHtml } from './escape.js';
import {
  STEP_GLYPHS,
  durationLabel,
  hookLabel,
  statusClass,
  statusLabel,
} from './format.js';
import type { Translator } from './i18n.js';

function renderDiagnostic(step: ReportStep, t: Translator): string {
  if (step.status === 'undefined') {
    const suggestions = step.suggestions ?? [];
    const lead = suggestions.length
      ? t.t('report.diagnostic.undefinedSuggestions')
      : t.t('report.diagnostic.undefined');
    const snippets = suggestions
      .map((suggestion) => {
        const language = suggestion.language
          ? `<span class="snippetLang">${escapeHtml(suggestion.language)}</span>`
          : '';
        return `<div class="snippet">${language}<pre><code>${escapeHtml(suggestion.code)}</code></pre></div>`;
      })
      .join('');
    return `<div class="diagnostic" data-diagnostic="undefined"><p class="diagnosticLead">${lead}</p>${snippets}</div>`;
  }
  if (step.status === 'ambiguous') {
    const definitions = step.definitions ?? [];
    const items = definitions
      .map(
        (definition) =>
          `<li><code class="definitionPattern">${escapeHtml(definition.pattern)}</code>${definition.source ? `<span class="definitionSource">${escapeHtml(displayUri(definition.source))}</span>` : ''}</li>`,
      )
      .join('');
    const list = items ? `<ul class="definitions">${items}</ul>` : '';
    return `<div class="diagnostic" data-diagnostic="ambiguous"><p class="diagnosticLead">${t.t('report.diagnostic.ambiguous')}</p>${list}</div>`;
  }
  return '';
}

function renderStepText(step: ReportStep): string {
  const parameters = step.parameters;
  if (!parameters?.length) return escapeHtml(step.text);

  let cursor = 0;
  for (const parameter of parameters) {
    const end = parameter.start + parameter.value.length;
    if (
      !Number.isInteger(parameter.start) ||
      parameter.start < cursor ||
      !parameter.value.length ||
      end > step.text.length ||
      step.text.slice(parameter.start, end) !== parameter.value
    ) {
      return escapeHtml(step.text);
    }
    cursor = end;
  }

  cursor = 0;
  let html = '';
  for (const parameter of parameters) {
    const end = parameter.start + parameter.value.length;
    const matched = step.text.slice(parameter.start, end);
    html += escapeHtml(step.text.slice(cursor, parameter.start));
    html += `<span class="param" data-parameter-type="${escapeHtml(parameter.type)}">${escapeHtml(matched)}</span>`;
    cursor = end;
  }
  return html + escapeHtml(step.text.slice(cursor));
}

export function renderStep(
  step: ReportStep,
  scenarioName: string,
  t: Translator,
  staticMode = false,
  openAttachments = false,
): string {
  const diagnostic = renderDiagnostic(step, t);
  const docString = step.docString
    ? `<pre class="docString">${escapeHtml(step.docString)}</pre>`
    : '';
  const table = step.dataTable
    ? `<div class="tableWrap" tabindex="0" role="region" aria-label="${t.t('report.dataTable', { step: escapeHtml(step.text) })}"><table class="dataTable"><tbody>${step.dataTable
        .map(
          (row, index) =>
            `<tr>${row
              .map(
                (cell) =>
                  `<${index === 0 ? 'th' : 'td'}>${escapeHtml(cell)}</${index === 0 ? 'th' : 'td'}>`,
              )
              .join('')}</tr>`,
        )
        .join('')}</tbody></table></div>`
    : '';
  const error = step.message
    ? `<pre class="error">${escapeHtml(step.message)}</pre>`
    : '';
  const context = `${scenarioName}: ${step.keyword.trim()} ${step.text}`;
  const attachments = step.attachments
    .map((attachment) =>
      renderAttachment(attachment, context, t, staticMode, openAttachments),
    )
    .join('');
  return `<li class="step"${step.status === 'failed' ? ' data-status="failed"' : ''}><span class="stepMarker ${statusClass(step.status)}"><span aria-hidden="true">${STEP_GLYPHS[step.status]}</span><span class="sr">${statusLabel(step.status, t)}</span></span><div><span class="kw">${escapeHtml(step.keyword)}</span> <span class="stepText">${renderStepText(step)}</span>${diagnostic}${error}${docString}${table}${attachments}</div><span class="dur">${durationLabel(step.durationMs, t)}</span></li>`;
}

export function renderHook(
  hook: ReportHook | ReportRunHook,
  scenarioName: string,
  t: Translator,
  bareName = false,
  staticMode = false,
  openAttachments = false,
): string {
  const error = hook.message
    ? `<pre class="error">${escapeHtml(hook.message)}</pre>`
    : '';
  const label = hookLabel(hook, bareName);
  const attachments = hook.attachments
    .map((attachment) =>
      renderAttachment(
        attachment,
        `${scenarioName}: ${label}`,
        t,
        staticMode,
        openAttachments,
      ),
    )
    .join('');
  return `<li class="hook" data-status="${hook.status}"><span class="stepMarker ${statusClass(hook.status)}"><span aria-hidden="true">${STEP_GLYPHS[hook.status]}</span><span class="sr">${statusLabel(hook.status, t)}</span></span><div><span class="hookLabel">${escapeHtml(label)}</span>${error}${attachments}</div><span class="dur">${durationLabel(hook.durationMs, t)}</span></li>`;
}

export function renderRunHooks(
  model: ReportModel,
  t: Translator,
  staticMode = false,
): string {
  if (model.runHooks.length === 0) return '';
  return `<section class="runHooks" data-run-hooks aria-labelledby="run-hooks-heading"><h2 id="run-hooks-heading">${t.t('report.runHooks')}</h2><ul class="hooks">${model.runHooks.map((hook) => renderHook(hook, t.t('report.run'), t, true, staticMode)).join('')}</ul></section>`;
}
