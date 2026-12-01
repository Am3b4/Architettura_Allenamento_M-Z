import { describe, expect, it } from 'vitest';
import type { MealyFsm, MooreFsm } from '../engine/types';
import { fsmEdges, renderFsmSvg } from './fsm';
import { renderFigure } from './index';

const mealy: MealyFsm = {
  kind: 'mealy',
  states: ['00', '01', '10'],
  inputs: ['0', '1'],
  initial: '00',
  next: {
    '00': { '0': '00', '1': '01' },
    '01': { '0': '10', '1': '01' },
    '10': { '0': '00', '1': '01' },
  },
  output: {
    '00': { '0': '0', '1': '0' },
    '01': { '0': '0', '1': '0' },
    '10': { '0': '0', '1': '1' },
  },
};

const moore: MooreFsm = {
  kind: 'moore',
  states: ['A', 'B'],
  inputs: ['0', '1'],
  initial: 'B',
  next: { A: { '0': 'B', '1': 'B' }, B: { '0': 'A', '1': 'B' } },
  output: { A: '1', B: '0' },
};

describe('renderer degli automi', () => {
  it('raggruppa le transizioni per coppia di stati', () => {
    const e = fsmEdges(mealy);
    expect(e).toContainEqual({ from: '10', to: '01', label: '1/1' });
    expect(e).toContainEqual({ from: '00', to: '00', label: '0/0' });
    expect(e.length).toBe(6);
    expect(fsmEdges(moore)).toContainEqual({ from: 'A', to: 'B', label: '0, 1' });
  });

  it('disegna tutti gli stati, le etichette e lo stato iniziale', () => {
    for (const f of [mealy, moore]) {
      const svg = renderFsmSvg(f);
      expect(svg.startsWith('<svg')).toBe(true);
      for (const s of f.states) expect(svg).toContain(`data-state="${s}"`);
      for (const e of fsmEdges(f)) expect(svg).toContain(`>${e.label}</text>`);
      // one arrow per edge + the initial arrow
      expect(svg.match(/marker-end=/g)?.length).toBe(fsmEdges(f).length + 1);
    }
    // Moore: output inside the state
    expect(renderFsmSvg(moore)).toContain('>1</text>');
  });

  it('renderFigure gestisce i dati non validi senza eccezioni', () => {
    const svg = renderFigure({
      kind: 'netlist',
      netlist: { inputs: ['a'], outputs: ['f'], components: [] },
    });
    expect(svg).toContain('Figura non disponibile');
  });
});
