import { describe, expect, it } from 'vitest';
import {
  javascriptScripts,
  scriptBlocks,
} from '../helpers/baseline-s4-helpers.js';

describe('baseline HTML script scanner', () => {
  it.each([
    ['space before >', '</script >'],
    ['attribute before >', '</script foo>'],
    ['slash before >', '</script/>'],
    ['uppercase', '</SCRIPT>'],
  ])('closes a script at an HTML-compliant %s end tag', (_name, endTag) => {
    const html = `<script>var a = 1;${endTag}<p>after</p>`;

    expect(scriptBlocks(html)).toEqual([
      { attributes: '', content: 'var a = 1;' },
    ]);
  });

  it('does not treat </scriptx> as an end tag and stops at the first real end tag', () => {
    const html = '<script>const x = "</scriptx>";</script><script>b()</script>';

    expect(scriptBlocks(html)).toEqual([
      { attributes: '', content: 'const x = "</scriptx>";' },
      { attributes: '', content: 'b()' },
    ]);
  });

  it('keeps quoted > characters inside start-tag attributes', () => {
    const html = '<script data-x="a>b" type="text/javascript">code()</script>';

    expect(scriptBlocks(html)).toEqual([
      {
        attributes: ' data-x="a>b" type="text/javascript"',
        content: 'code()',
      },
    ]);
  });

  it('keeps <script> text inside content from re-opening the scanner', () => {
    const html = '<script>const s = "<script>";</script><p>after</p>';

    expect(scriptBlocks(html)).toEqual([
      { attributes: '', content: 'const s = "<script>";' },
    ]);
  });

  it('skips application/json scripts while preserving document order for JavaScript', () => {
    const html =
      '<script>a()</script><script type="application/json">{"x":1}</script><script type="text/javascript">b()</script>';

    expect(javascriptScripts(html)).toEqual(['a()', 'b()']);
    expect(scriptBlocks(html)).toEqual([
      { attributes: '', content: 'a()' },
      {
        attributes: ' type="application/json"',
        content: '{"x":1}',
      },
      {
        attributes: ' type="text/javascript"',
        content: 'b()',
      },
    ]);
  });

  it('scanning stays linear across many near-miss end tags', () => {
    const misses = '</scriptx>'.repeat(20_000);
    const html = `<script>${misses}</script>`;

    expect(scriptBlocks(html)).toEqual([{ attributes: '', content: misses }]);
  });
});
