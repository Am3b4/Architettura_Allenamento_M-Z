import { describe, expect, it } from 'vitest';
import { equivalent, functionFromExpr, parseBool } from '../../src/engine/bool';
import { simulateComb, validateNetlist } from '../../src/engine/circuit';
import {
  allShortestSequences,
  analyzeSequential,
  excitationTable,
  fsmEquivalent,
  shortestInputSequence,
  simulateFsm,
} from '../../src/engine/fsm';
import { checkMinimal, minimizeSop } from '../../src/engine/minimize';
import type { BoolFunction, Fsm, MealyFsm, Netlist } from '../../src/engine/types';
import md from './seq.md?raw';

const P = (s: string) => {
  const r = parseBool(s);
  if (!r.ok) throw new Error(`parse: ${s}`);
  return r.value;
};
const eq = (a: string, b: string) => equivalent(P(a), P(b)).equivalent;

const nets = [...md.matchAll(/```netlist\n([\s\S]*?)```/g)].map(
  (m) => JSON.parse(m[1]!) as Netlist,
);
const [analysisNet, synthNet, romNet] = nets as [Netlist, Netlist, Netlist];

describe('seq (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser; i netlist sono validi', () => {
    const all = [...md.matchAll(/`b:([^`]+)`/g)].map((m) => m[1]!);
    expect(all.length).toBeGreaterThan(20);
    for (const s of all) expect(parseBool(s).ok, s).toBe(true);
    expect(nets).toHaveLength(3);
    for (const n of nets) expect(validateNetlist(n)).toEqual([]);
  });

  it('analisi: tabella, equazioni, tipo di automa, stato iniziale', () => {
    const a = analyzeSequential(analysisNet);
    expect(a.stateVars).toEqual(['q1', 'q2']);
    expect(a.fsm.kind).toBe('mealy');
    expect(a.fsm.initial).toBe('01');
    // equazioni
    const q1 = a.nextStateEq['q1']!;
    const q2 = a.nextStateEq['q2']!;
    expect(equivalent(q1, P("q2'A + q2A'")).equivalent).toBe(true);
    expect(equivalent(q2, P("q1'q2'A")).equivalent).toBe(true);
    expect(equivalent(q2, P("(Aq1')q2' + (q1 + q2)'q2")).equivalent).toBe(true);
    expect(equivalent(a.outputEq['z']!, P('Aq2')).equivalent).toBe(true);
    expect(equivalent(a.excitation['FF1']!['D']!.sop, P('A^q2')).equivalent).toBe(true);
    expect(equivalent(a.excitation['FF2']!['J']!.sop, P("Aq1'")).equivalent).toBe(true);
    expect(equivalent(a.excitation['FF2']!['K']!.sop, P('q1 + q2')).equivalent).toBe(true);
    // tabella completa, riga per riga (con i pin letti dalla simulazione)
    for (const r of a.table) {
      const env = { A: Number(r.input) as 0 | 1 };
      const st = { q1: Number(r.state[0]) as 0 | 1, q2: Number(r.state[1]) as 0 | 1 };
      const v = simulateComb(analysisNet, env, st);
      const row = [
        r.state[0],
        r.state[1],
        r.input,
        v['d1'],
        v['j2'],
        v['k2'],
        r.next[0],
        r.next[1],
        r.output,
      ];
      expect(md, `riga ${r.state}${r.input}`).toContain(`| ${row.join(' | ')} |`);
    }
    // archi dell'automa citati nel testo
    const f = a.fsm as MealyFsm;
    const arc = (s: string, i: string) => `${i}/${f.output[s]![i]} → \`${f.next[s]![i]}\``;
    for (const s of f.states) expect(md, s).toContain(`\`${s}\`: ${arc(s, '0')}, ${arc(s, '1')}`);
  });

  it('sequenza più breve sull’automa di analisi', () => {
    const a = analyzeSequential(analysisNet);
    expect(shortestInputSequence(a.fsm, '01', '11')).toEqual(['1', '1']);
    expect(allShortestSequences(a.fsm, '01', '11')).toEqual([['1', '1']]);
    expect(md).toContain('lunghezza 2 ed è A = 1, 1 (unica)');
    const sim = simulateFsm(a.fsm, '01', ['1', '1']);
    expect(sim.states).toEqual(['01', '00', '11']);
    expect(sim.outputs).toEqual(['1', '0']);
    expect(md).toContain('`01` →(1/1) `00` →(1/0) `11`');
    // livelli della visita
    expect(a.fsm.next['01']).toEqual({ '0': '10', '1': '00' });
    expect(a.fsm.next['10']).toEqual({ '0': '00', '1': '10' });
    expect(a.fsm.next['00']).toEqual({ '0': '00', '1': '11' });
  });

  it('sintesi: automa progettato, tabella, equazioni minime', () => {
    // automa progettato: S0=00, S1=01, S2=10; simboli x1x0, negativo se x1 = 1
    const inputs = ['00', '01', '10', '11'];
    const next: Record<string, Record<string, string>> = { '00': {}, '01': {}, '10': {} };
    const output: Record<string, Record<string, string>> = { '00': {}, '01': {}, '10': {} };
    for (const x of inputs) {
      const neg = x[0] === '1';
      next['00']![x] = neg ? '01' : '00';
      next['01']![x] = neg ? '10' : '00';
      next['10']![x] = neg ? '10' : '00';
      output['00']![x] = '0';
      output['01']![x] = '0';
      output['10']![x] = neg ? '0' : '1';
    }
    const designed: MealyFsm = {
      kind: 'mealy',
      states: ['00', '01', '10'],
      inputs,
      initial: '00',
      next,
      output,
    };
    const T = excitationTable('T');
    expect(T.rows.map((r) => r.pins['T'])).toEqual([0, 1, 1, 0]);
    const V = ['q1', 'q0', 'x1', 'x0'];
    const cols: Record<string, (0 | 1 | '-')[]> = { T1: [], T0: [], z: [] };
    for (let i = 0; i < 16; i++) {
      const q = (i >> 2).toString(2).padStart(2, '0');
      const x = (i & 3).toString(2).padStart(2, '0');
      let cells: (string | number)[];
      if (q === '11') {
        cells = ['-', '-', '-', '-', '-'];
        for (const k of ['T1', 'T0', 'z']) cols[k]!.push('-');
      } else {
        const nq = next[q]![x]!;
        const z = Number(output[q]![x]);
        const t1 = Number(q[0]) ^ Number(nq[0]);
        const t0 = Number(q[1]) ^ Number(nq[1]);
        cols['T1']!.push(t1 as 0 | 1);
        cols['T0']!.push(t0 as 0 | 1);
        cols['z']!.push(z as 0 | 1);
        cells = [nq[0]!, nq[1]!, z, t1, t0];
      }
      const row = [q[0], q[1], x[0], x[1], ...cells];
      expect(md, `riga ${i}`).toContain(`| ${row.join(' | ')} |`);
    }
    const fn = (c: (0 | 1 | '-')[]): BoolFunction => ({
      vars: V,
      on: c.flatMap((v, i) => (v === 1 ? [i] : [])),
      dc: c.flatMap((v, i) => (v === '-' ? [i] : [])),
    });
    const expected = {
      T1: { eq: "q0x1 + q1x1'", on: [6, 7, 8, 9], cost: { terms: 2, literals: 4 } },
      T0: { eq: "q0 + q1'x1", on: [2, 3, 4, 5, 6, 7], cost: { terms: 2, literals: 3 } },
      z: { eq: "q1x1'", on: [8, 9], cost: { terms: 1, literals: 2 } },
    };
    for (const [k, e] of Object.entries(expected)) {
      const f = fn(cols[k]!);
      expect(f.on, k).toEqual(e.on);
      expect(f.dc).toEqual([12, 13, 14, 15]);
      const res = minimizeSop(f);
      expect(res.cost, k).toEqual(e.cost);
      expect(res.solutions).toHaveLength(1);
      expect(checkMinimal(P(e.eq), f, 'sop').minimal, k).toBe(true);
      expect(md).toContain(`\`b:${e.eq}\``);
    }
    expect(md).toContain('`b:q0x1`');
    expect(md).toContain("`b:q1'x1`");
    // il circuito disegnato realizza l'automa progettato (porte e ROM)
    for (const net of [synthNet, romNet]) {
      const a = analyzeSequential(net);
      expect(a.stateVars).toEqual(['q1', 'q0']);
      expect(a.fsm.initial).toBe('00');
      const r = fsmEquivalent(designed as Fsm, a.fsm);
      expect(r.equivalent, JSON.stringify(r.counterexample)).toBe(true);
    }
    // equazioni del netlist a porte
    const a = analyzeSequential(synthNet);
    expect(equivalent(a.excitation['FF1']!['T']!.sop, P("q0x1 + q1x1'")).equivalent).toBe(true);
    expect(equivalent(a.excitation['FF0']!['T']!.sop, P("q0 + q1'x1")).equivalent).toBe(true);
    expect(equivalent(a.outputEq['z']!, P("q1x1'")).equivalent).toBe(true);
    expect(eq("q0x1 + q1x1'", "q1x1' + q0x1")).toBe(true);
    expect(functionFromExpr(P("q1x1'"), V).on).toHaveLength(4);
  });

  it('ROM: contenuto delle parole', () => {
    const rom = romNet.components.find((c) => c.kind === 'rom');
    if (rom?.kind !== 'rom') throw new Error('ROM mancante');
    // parole attese, calcolate dal circuito a porte (dc → 000)
    const gate = analyzeSequential(synthNet);
    const words = Array.from({ length: 16 }, (_, i) => {
      const q = (i >> 2).toString(2).padStart(2, '0');
      if (q === '11') return '000';
      const x = (i & 3).toString(2).padStart(2, '0');
      const nq = gate.fsm.next[q]![x]!;
      const t = [0, 1].map((k) => Number(q[k]) ^ Number(nq[k]));
      return `${t[0]}${t[1]}${(gate.fsm as MealyFsm).output[q]![x]}`;
    });
    expect(rom.words).toEqual(words);
    for (const w of words) expect(md).toContain(`\`${w}\``);
    expect(md).toContain('2<sup>n+m</sup>');
  });

  it('più sequenze minime sull’automa di sintesi', () => {
    const a = analyzeSequential(synthNet);
    expect(allShortestSequences(a.fsm, '10', '00')).toEqual([['00'], ['01']]);
    expect(shortestInputSequence(a.fsm, '10', '00')).toEqual(['00']);
    expect(simulateFsm(a.fsm, '10', ['00']).outputs).toEqual(['1']);
    expect(md).toContain('`00` oppure `01`');
    // sovrapposizione: S2 con simbolo negativo resta in S2
    expect(a.fsm.next['10']!['10']).toBe('10');
  });
});
