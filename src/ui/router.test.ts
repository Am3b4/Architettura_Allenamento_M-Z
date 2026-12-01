import { describe, expect, it } from 'vitest';
import { href, parseHash, ROUTES } from './router';

describe('parseHash', () => {
  it('hash vuoto o radice → home', () => {
    expect(parseHash('')).toEqual({ route: 'home', params: [] });
    expect(parseHash('#')).toEqual({ route: 'home', params: [] });
    expect(parseHash('#/')).toEqual({ route: 'home', params: [] });
  });

  it('riconosce tutte le pagine principali', () => {
    for (const r of ROUTES.filter((x) => x.id !== 'home')) {
      expect(parseHash(`#${r.path}`).route).toBe(r.id);
    }
  });

  it('estrae i parametri e ignora la query', () => {
    expect(parseHash('#/teoria/ieee754/?x=1')).toEqual({ route: 'teoria', params: ['ieee754'] });
    expect(parseHash('#/Allenamento/E2')).toEqual({ route: 'allenamento', params: ['E2'] });
  });

  it('percorso sconosciuto → route null', () => {
    expect(parseHash('#/inesistente')).toEqual({ route: null, params: ['inesistente'] });
  });

  it('hash malformato con % non fa crashare parseHash', () => {
    expect(parseHash('#/teoria/%E0%A4%A')).toEqual({ route: null, params: [] });
    expect(parseHash('#/allenamento/100%')).toEqual({ route: null, params: [] });
  });
});

describe('href', () => {
  it('è l’inverso di parseHash', () => {
    expect(href('home')).toBe('#/');
    expect(href('teoria', 'ieee754')).toBe('#/teoria/ieee754');
    for (const r of ROUTES.filter((x) => x.id !== 'home'))
      expect(parseHash(href(r.id, 'a b')).route).toBe(r.id);
    expect(parseHash(href('teoria', 'a b')).params).toEqual(['a b']);
  });
});
