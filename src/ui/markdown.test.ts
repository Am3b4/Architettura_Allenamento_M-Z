import { describe, expect, it } from 'vitest';
import { boolHtml, mdInline, mdToHtml } from './markdown';

describe('markdown', () => {
  it('renders `b:` code as a Boolean expression with overlines', () => {
    const html = mdInline("f = `b:(ab)' + c`");
    expect(html).toContain('class="bool"');
    expect(html).toContain('<span class="ov">ab</span>');
    expect(boolHtml('a +')).toContain('<code>');
  });

  it('turns {#anchor} into a heading id and wraps tables', () => {
    const html = mdToHtml(
      '## Arrotondamento {#arrotondamento}\n\n| a | b |\n|---|---|\n| 1 | 0 |\n',
    );
    expect(html).toContain('<h2 id="arrotondamento" tabindex="-1">Arrotondamento</h2>');
    expect(html).toContain('<div class="scroll-x"><table>');
  });
});
