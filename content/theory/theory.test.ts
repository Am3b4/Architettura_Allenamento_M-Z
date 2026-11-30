import { describe, expect, it } from 'vitest';
import { CARDS, TOPICS } from '../topics';

// Struttura delle schede (docs/CONTENUTI.md, UAC-THE-1/2/4).
const FILES = import.meta.glob('./*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const cards = Object.entries(FILES).map(([path, md]) => ({
  id: path.replace(/^\.\//, '').replace(/\.md$/, ''),
  md,
}));

const anchorsOf = (md: string) =>
  [...md.matchAll(/^#{2,4} .*\{#([a-z0-9-]+)\}\s*$/gm)].map((m) => m[1]!);

describe('schede di teoria', () => {
  it('ogni file corrisponde a una scheda della tassonomia', () => {
    const known = new Set(CARDS.map((c) => c.id));
    for (const c of cards) expect(known.has(c.id), c.id).toBe(true);
  });

  for (const { id, md } of cards) {
    describe(id, () => {
      it('ha titolo, fonti, esempio svolto ed errori tipici (UAC-THE-1)', () => {
        expect(md).toMatch(/^# \S/m);
        expect(md).toMatch(/^> Fonti: /m);
        expect(md).toMatch(/^#{2,3} Esempi?o? svolt[oi].*\{#/m);
        expect(md).toMatch(/^## Errori tipici \{#errori-tipici\}/m);
      });

      it('contiene tutte le ancore assegnate dalla tassonomia, senza duplicati', () => {
        const anchors = anchorsOf(md);
        expect(new Set(anchors).size, anchors.join(',')).toBe(anchors.length);
        for (const t of TOPICS.filter((x) => x.card === id))
          expect(anchors, `${t.id} → #${t.anchor}`).toContain(t.anchor);
      });

      it('i link interni usano il router (#/teoria/...) e puntano a sezioni esistenti', () => {
        for (const m of md.matchAll(/\]\((#[^)]*)\)/g)) {
          const target = m[1]!;
          expect(target, target).toMatch(/^#\/teoria\/[a-z0-9.]+(\/[a-z0-9-]+)?$/);
          const [, , card, anchor] = target.split('/');
          const other = cards.find((c) => c.id === card);
          if (other && anchor) expect(anchorsOf(other.md), target).toContain(anchor);
        }
      });

      it('niente LaTeX né HTML diverso da sup/sub', () => {
        expect(md).not.toMatch(/\$[^$\n]+\$|\\frac|\\overline/);
        for (const m of md.matchAll(/<\/?([a-z]+)[^>]*>/g)) expect(['sup', 'sub']).toContain(m[1]);
      });
    });
  }
});

describe('schede richieste in Fase 2 (numeri e Boole)', () => {
  it('esistono tutte', () => {
    for (const id of [
      'num.basi',
      'num.interi',
      'num.ieee754',
      'bool.alg',
      'bool.forme',
      'bool.universali',
      'min.kmap',
      'comb',
    ])
      expect(FILES[`./${id}.md`], id).toBeDefined();
  });
});
