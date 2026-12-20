import { describe, expect, it } from 'vitest';
import { displayUri } from '../src/summary.js';

const USER = 'alice';

describe('display URI multi-byte percent decoding', () => {
  it.each([
    {
      name: 'two-byte UTF-8',
      uri: `file:///home/${USER}/proj/caf%C3%A9.feature`,
      expected: 'proj/caf%C3%A9.feature',
    },
    {
      name: 'three-byte UTF-8',
      uri: `file:///home/${USER}/proj/%E2%9C%93.feature`,
      expected: 'proj/%E2%9C%93.feature',
    },
    {
      name: 'four-byte UTF-8',
      uri: `file:///home/${USER}/proj/%F0%9F%98%80.feature`,
      expected: 'proj/%F0%9F%98%80.feature',
    },
    {
      name: 'double-encoded UTF-8',
      uri: `file:///home/${USER}/proj/caf%25C3%25A9.feature`,
      expected: 'proj/caf%25C3%25A9.feature',
    },
  ])(
    'keeps surviving raw encoding for $name and stays idempotent',
    ({ uri, expected }) => {
      const display = displayUri(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
    },
  );

  it('keeps frozen invalid bytes and resumes in a later pass with raw slices', () => {
    const uri = `file:///home/${USER}/proj/%FFa%25%32%35login.feature`;
    const display = displayUri(uri);

    expect(display).toBe('proj/%FFa%25%32%35login.feature');
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });

  it('decodes an encoded multi-byte authority host observably and idempotently', () => {
    const uri = `file://caf%C3%A9host/home/${USER}/proj/login.feature`;
    const display = displayUri(uri);

    expect(display).toBe('caféhost/proj/login.feature');
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });

  it.each([
    { name: 'overlong', sequence: '%C0%AF' },
    { name: 'surrogate', sequence: '%ED%A0%80' },
    { name: 'out-of-range', sequence: '%F4%90%80%80' },
    { name: 'truncated', sequence: '%E2%82' },
  ])(
    'keeps an invalid $name UTF-8 sequence literal and idempotent',
    ({ sequence }) => {
      const uri = `file:///home/${USER}/proj/${sequence}.feature`;
      const display = displayUri(uri);

      expect(display).toBe(`proj/${sequence}.feature`);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
    },
  );
});
