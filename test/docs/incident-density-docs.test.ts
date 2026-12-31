import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function doc(path: string): string {
  return readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
}

describe('incident density documentation', () => {
  it('records the density contract, log wrapper and measured assets in DESIGN.md', () => {
    const design = doc('DESIGN.md');

    expect(design).toContain('`.logBox`');
    expect(design).toContain('incidentCompact');
    expect(design).toContain('46,298 B');
    expect(design).toContain('`0bba59d6…`');
    expect(design).toContain('17,492 bytes');
    expect(design).toContain('`c1800e45…`');
    expect(design).toContain('511,479 B');
  });

  it('records the incident seam, log wrapper, no-JS split and parity pins in ARCHITECTURE.md', () => {
    const architecture = doc('docs/ARCHITECTURE.md');

    expect(architecture).toContain('`.logBox`');
    expect(architecture).toContain('incidentCompact');
    expect(architecture).toContain('46,298 B');
    expect(architecture).toContain('`0bba59d6…`');
    expect(architecture).toContain('`c1800e45…`');
    expect(architecture).toContain('`01e91040…`');
    expect(architecture).toContain('`13e5e7d1…`');
    expect(architecture).toContain('Static reports stay fully expanded');
    expect(architecture).toContain(
      'default no-JS reports keep the incident panel expanded',
    );
  });

  it('documents collapsed attachments, static/print/no-JS and resolution in LIMITATIONS.md and BACKLOG.md', () => {
    const limitations = doc('docs/LIMITATIONS.md');
    const backlog = doc('docs/BACKLOG.md');

    expect(limitations).toContain('closed native');
    expect(limitations).toContain('`.logBox`');
    expect(limitations).toContain('17,492 B');
    expect(limitations).toContain('46,298 B');
    expect(limitations).toContain('incident-panel-density');
    expect(backlog).toContain('Resolved in 0.10.0');
    expect(backlog).toContain('incident-panel-density');
    expect(backlog).toContain('#43');
    expect(backlog).toContain('7b37091');
    expect(backlog).toContain('5953a9b');
    expect(backlog).toContain('0d7ff32');
    expect(backlog).toContain('gate-evidence.md');
  });

  it('keeps existing keys and records the both-locale layout check in I18N.md', () => {
    const i18n = doc('docs/I18N.md');

    expect(i18n).toContain('incident-panel-density');
    expect(i18n).toContain('`client.*` key count stays 21');
    expect(i18n).toContain('reuse existing');
    expect(i18n).toContain('German and English density labels');
    expect(i18n).toContain('test/e2e/incident-density.spec.ts');
    expect(i18n).toContain('test/e2e/incident.spec.ts');
    expect(i18n).toContain('320 px / 200 %');
  });

  it('pins current stylesheet sizes and narrowed panel/no-JS wording', () => {
    const comparison = doc('docs/COMPARISON.md');
    const readme = doc('README.md');

    expect(comparison).toContain('53,275 B');
    expect(comparison).toContain('46,371 B');
    expect(readme).not.toContain(
      'static, no-JavaScript, print and PDF views stay expanded',
    );
    expect(readme).toMatch(
      /static, no-JavaScript, print and PDF views keep the panel\s+expanded/,
    );
    expect(readme).toContain('keeps those disclosures closed but operable');
  });
});
