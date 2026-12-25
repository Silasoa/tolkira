import { describe, expect, it } from 'vitest';
import { analyzePath } from '../../src/display-path.js';
import { displayUri } from '../../src/summary.js';

const USER = 'alice';
const PROJ = `file:///home/${USER}/proj`;

describe('display URI strict UTF-8 percent decoding', () => {
  it.each([
    { name: 'one-byte ASCII', escape: '%41', expected: 'A' },
    { name: 'two-byte UTF-8', escape: 'caf%C3%A9', expected: 'café' },
    { name: 'three-byte UTF-8', escape: '%E2%9C%93', expected: '✓' },
    { name: 'four-byte UTF-8', escape: '%F0%9F%98%80', expected: '😀' },
    { name: 'double-encoded UTF-8', escape: 'caf%25C3%25A9', expected: 'café' },
    { name: 'nested UTF-8 layers', escape: '%2525C3%2525A9', expected: 'é' },
    {
      name: 'hex case is preserved only for invalid literals',
      escape: '%7e%4A',
      expected: '~J',
    },
  ])('decodes $name', ({ escape, expected }) => {
    const uri = `${PROJ}/${escape}.feature`;
    const display = displayUri(uri);

    expect(display).toBe(`proj/${expected}.feature`);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });

  it.each([
    { name: 'invalid leading FF', escape: '%FF', literal: '%FF' },
    { name: 'invalid leading FE', escape: '%FE', literal: '%FE' },
    {
      name: 'out-of-range F5 start',
      escape: '%F5%80%80%80',
      literal: '%F5%80%80%80',
    },
    {
      name: 'out-of-range F4 start',
      escape: '%F4%90%80%80',
      literal: '%F4%90%80%80',
    },
    { name: 'overlong two-byte C0', escape: '%C0%AF', literal: '%C0%AF' },
    { name: 'overlong two-byte C1', escape: '%C1%BF', literal: '%C1%BF' },
    {
      name: 'overlong three-byte E0',
      escape: '%E0%80%80',
      literal: '%E0%80%80',
    },
    { name: 'surrogate ED A0', escape: '%ED%A0%80', literal: '%ED%A0%80' },
    { name: 'lone continuation byte', escape: '%80', literal: '%80' },
    { name: 'stale continuation byte', escape: '%BF', literal: '%BF' },
    { name: 'truncated two-byte lead', escape: '%C3', literal: '%C3' },
    {
      name: 'truncated three-byte sequence',
      escape: '%E2%82',
      literal: '%E2%82',
    },
    {
      name: 'truncated four-byte sequence',
      escape: '%F0%9F%98',
      literal: '%F0%9F%98',
    },
    {
      name: 'bad continuation in three-byte sequence',
      escape: '%E2%28%A1',
      literal: '%E2(%A1',
    },
    { name: 'uppercase invalid literal', escape: '%ff', literal: '%ff' },
    {
      name: 'lowercase invalid literal',
      escape: '%e0%80%80',
      literal: '%e0%80%80',
    },
  ])('keeps $name literal and re-parse-stable', ({ escape, literal }) => {
    const uri = `${PROJ}/${escape}.feature`;
    const display = displayUri(uri);

    expect(display).toBe(`proj/${literal}.feature`);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analyzePath(uri).parts).toEqual(['proj', `${literal}.feature`]);
  });

  it('resumes decoding after an invalid byte', () => {
    expect(displayUri(`${PROJ}/%FF%41%C3%A9.feature`)).toBe(
      'proj/%FFAé.feature',
    );
    expect(displayUri(`${PROJ}/%C3%28%C3%A9.feature`)).toBe(
      'proj/%C3(é.feature',
    );
    expect(displayUri(`${PROJ}/%E0%80%80%41.feature`)).toBe(
      'proj/%E0%80%80A.feature',
    );
    expect(displayUri(`${PROJ}/%FFlogin.feature`)).toBe(
      'proj/%FFlogin.feature',
    );
  });

  it.each([
    { name: 'decoded control between bytes', uri: '%C3%07%A9', expected: 'é' },
    {
      name: 'literal control between bytes',
      uri: '%C3\u0007%A9',
      expected: 'é',
    },
    {
      name: 'gap between percent and continuation',
      uri: '%C3%\u0007A9',
      expected: 'é',
    },
    {
      name: 'control between percent triple and continuation',
      uri: '%C3\u0007%A9',
      expected: 'é',
    },
    {
      name: 'control before invalid continuation leaves literal then valid escape',
      uri: '%C3%07%28',
      expected: '%C3(',
    },
    {
      name: 'invalid byte then gap then slash',
      uri: '%FF\u0007%2F',
      expected: '%FF/',
    },
  ])(
    'absorbs gaps inside and across percent escapes for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);

      expect(display).toBe(expected);
      expect(displayUri(display)).toBe(display);
      expect(analyzePath(uri)).toEqual({
        absolute: false,
        path: expected,
        parts: [],
      });
    },
  );

  it('decodes a multi-byte authority host observably and idempotently', () => {
    const uri = `file://caf%C3%A9host/home/${USER}/proj/login.feature`;
    const display = displayUri(uri);

    expect(display).toBe('caféhost/proj/login.feature');
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analyzePath(uri).parts).toEqual([
      'caféhost',
      'proj',
      'login.feature',
    ]);
  });

  it('keeps an invalid authority host literal and stable', () => {
    const uri = `file://x%FFy/home/${USER}/proj/login.feature`;
    const display = displayUri(uri);

    expect(display).toBe('x%FFy/proj/login.feature');
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });

  it('never decodes invalid bytes into a valid escape on a later pass', () => {
    expect(displayUri('features/%25%46.feature')).toBe('features/%F.feature');
    expect(displayUri('features/%FF%46.feature')).toBe('features/%FFF.feature');
    expect(displayUri('features/%E0%80%80%41.feature')).toBe(
      'features/%E0%80%80A.feature',
    );
    expect(displayUri('features/%FF%34%31.feature')).toBe(
      'features/%FF41.feature',
    );
  });
});
