import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('S26 client contract guards', () => {
  it('defers the initial revealHash to load unless the document is complete', async () => {
    const client = await readFile(
      new URL('../../src/render/report-client.ts', import.meta.url),
      'utf8',
    );

    expect(client).toMatch(/readyState/);
    expect(client).toMatch(/addEventListener\(\s*['"]load['"]/);
    expect(client).toMatch(/['"]complete['"]/);
  });
});
