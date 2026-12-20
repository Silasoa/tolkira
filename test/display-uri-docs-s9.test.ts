import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function readDoc(relative: string): string {
  return readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8');
}

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

const agent = readDoc('docs/AGENT-INTERFACE.md');
const limitations = readDoc('docs/LIMITATIONS.md');

describe('S9 display-URI hardening documentation', () => {
  it('pins the hardened AGENT-INTERFACE display-URI contract and removes the B-067 exclusion', () => {
    const text = normalized(agent);

    expect(text).not.toContain('The home comparison decodes once');
    expect(text).not.toContain('outside the no-user-name guarantee (B-067)');
    expect(text).not.toContain('is not treated as home');
    expect(text).toMatch(/four (?:decode )?passes|4 passes/i);
    expect(text).toMatch(/invalid `%`|invalid percent/i);
    expect(text).toMatch(/double-encoded/i);
    expect(text).toMatch(/adjacent/i);
    expect(text).toMatch(/trailing (?:Windows )?(?:dot|space)/i);
    expect(text).toMatch(/encoded authority/i);
    expect(text).toMatch(/idempoten/i);
    expect(text).toMatch(/linear/i);
    expect(text).toMatch(/re-baselin/i);
    expect(text).toMatch(/0\.9\.0/);
  });

  it('documents remaining display-URI edge classes and the edge baseline migration in LIMITATIONS', () => {
    const text = normalized(limitations);

    expect(text).toMatch(/display[- ]URI/i);
    expect(text).toMatch(/edge (?:display )?URI|changed edge/i);
    expect(text).toMatch(
      /four (?:decode )?passes|4 passes|decode (?:passes|cap)/i,
    );
    expect(text).toMatch(/re-baselin/i);
    expect(text).toMatch(/0\.9\.0/);
    expect(text).toMatch(/attachment|log bod|producer payload/i);
  });
});
