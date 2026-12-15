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

  it('draws ```netlist and ```fsm blocks as SVG figures', () => {
    const fence = (lang: string, body: string) => ['```' + lang, body, '```', ''].join('\n');
    const net = JSON.stringify({
      inputs: ['a', 'b'],
      outputs: ['f'],
      components: [{ kind: 'gate', id: 'g1', type: 'and', inputs: ['a', 'b'], output: 'f' }],
    });
    const html = mdToHtml('Testo\n\n' + fence('netlist', net));
    expect(html).toContain('<figure class="figure">');
    expect(html).toContain('<svg');
    expect(html).toContain('data-id="g1"');
    const fsm = JSON.stringify({
      kind: 'moore',
      states: ['A'],
      inputs: ['0'],
      initial: 'A',
      next: { A: { '0': 'A' } },
      output: { A: '1' },
    });
    expect(mdToHtml(fence('fsm', fsm))).toContain('data-state="A"');
    expect(mdToHtml(fence('netlist', '{oops'))).toContain('Figura non disponibile');
    expect(mdToHtml(fence('js', 'let x = 1;'))).toContain('<pre><code');
  });

  it('sanitizes raw HTML tags and dangerous link schemes while keeping sup/sub', () => {
    const html = mdToHtml(
      '2<sup>8</sup> <script>alert(1)</script> [bad](javascript:alert(1)) [ok](#/teoria/ff)',
    );
    expect(html).toContain('<sup>8</sup>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('href="#/teoria/ff"');
  });

  it('renders ```prova blocks as a self-check with the solution behind a disclosure', () => {
    const html = mdToHtml(
      ['```prova', 'Semplifica `b:a + ab`.', '---', 'Assorbimento: **`b:a`**.', '```', ''].join(
        '\n',
      ),
    );
    expect(html).toContain('<section class="try" aria-label="Prova tu">');
    expect(html).toContain('<div class="try-q"><p>Semplifica <span class="bool"');
    expect(html).toContain('<details class="try-sol"><summary>Mostra la soluzione</summary>');
    expect(html).toContain('<strong><span class="bool"');
    // Without a solution there is no disclosure.
    expect(mdToHtml('```prova\nSolo domanda.\n```\n')).not.toContain('<details');
  });

  it('turns blockquotes opened by a keyword into callouts and marks the sources', () => {
    expect(mdToHtml('> **Attenzione:** il riporto non decide l’overflow.')).toContain(
      '<div class="callout callout-warn" role="note">',
    );
    expect(mdToHtml('> **Trucco.** Copia fino al primo 1.')).toContain('callout-tip');
    expect(mdToHtml('> **Ricorda** il bias 15.')).toContain('callout-info');
    expect(mdToHtml('> Fonti: Slide del corso.')).toContain('<blockquote class="sources">');
    expect(mdToHtml('> Citazione qualsiasi.')).toContain('<blockquote>');
  });
});
