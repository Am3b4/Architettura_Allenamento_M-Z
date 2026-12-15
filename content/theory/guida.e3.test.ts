import { describe, expect, it } from 'vitest';
import { equivalent, parseBool } from '../../src/engine/bool';
import { ffNext, validateNetlist } from '../../src/engine/circuit';
import { allShortestSequences, analyzeSequential } from '../../src/engine/fsm';
import type { MealyFsm, Netlist } from '../../src/engine/types';
import { boolSnippets, P, structureRows, trySolutions } from './guide-test-utils';
import md from './guida.e3.md?raw';

const has = (s: string) => expect(md, s).toContain(s);
const nets = [...md.matchAll(/```netlist\n([\s\S]*?)\n```/g)].map(
  (m) => JSON.parse(m[1]!) as Netlist,
);
const [examNet, mooreNet] = nets as [Netlist, Netlist];

describe('guida.e3 (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser e le figure sono valide', () => {
    for (const s of boolSnippets(md)) expect(parseBool(s).ok, s).toBe(true);
    expect(nets).toHaveLength(2);
    for (const n of nets) expect(validateNetlist(n)).toEqual([]);
  });

  it('la struttura riporta le parti e i pesi della rubrica E3', () => {
    for (const row of structureRows('E3')) has(row);
  });

  it('esempio d’esame: tabella, automa e sequenza più breve', () => {
    const a = analyzeSequential(examNet);
    expect(a.stateVars).toEqual(['y1', 'y0']);
    expect([a.fsm.kind, a.fsm.initial]).toEqual(['mealy', '00']);
    expect(equivalent(a.nextStateEq['y1']!, P('(A^y0)^y1')).equivalent).toBe(true);
    expect(equivalent(a.nextStateEq['y0']!, P("y1'")).equivalent).toBe(true);
    expect(equivalent(a.outputEq['z']!, P('Ay1')).equivalent).toBe(true);
    for (const r of a.table) {
      const [y1, y0] = r.state.split('').map(Number) as [number, number];
      const A = Number(r.input);
      const t1 = A ^ y0;
      const d0 = 1 - y1;
      has(`| ${y1} ${y0} | ${A} | ${t1} | ${d0} | ${r.next[0]} | ${r.next[1]} | ${r.output} |`);
    }
    const fsm = a.fsm as MealyFsm;
    for (const s of ['00', '01', '10', '11'])
      has(
        `| ${s} | ${fsm.next[s]!['0']} / ${fsm.output[s]!['0']} | ${fsm.next[s]!['1']} / ${fsm.output[s]!['1']} |`,
      );
    expect(allShortestSequences(a.fsm, '00', '10')).toEqual([['1', '1']]);
    has('**A = 1, 1** (percorso 00 → 11 → 10)');
  });

  it('esercizi «Prova tu»', () => {
    const [s1, s2, s3] = trySolutions(md);
    const jk = [0, 1].flatMap((y) =>
      [0, 1].map((A) => ffNext('JK', { J: 1, K: A as 0 | 1 }, y as 0 | 1)),
    );
    expect(jk).toEqual([1, 1, 1, 0]);
    for (const y of [0, 1] as const)
      for (const A of [0, 1] as const)
        expect(ffNext('JK', { J: 1, K: A }, y)).toBe(Number(y === 0 || A === 0));
    expect(s1).toContain("**`b:y' + A'`**");

    const m = analyzeSequential(mooreNet);
    expect([m.fsm.kind, m.fsm.initial]).toEqual(['moore', '00']);
    expect(equivalent(m.nextStateEq['y1']!, P('y0')).equivalent).toBe(true);
    expect(equivalent(m.nextStateEq['y0']!, P("Ay1'")).equivalent).toBe(true);
    const next = m.fsm.next;
    expect(next).toEqual({
      '00': { '0': '00', '1': '01' },
      '01': { '0': '10', '1': '11' },
      '10': { '0': '00', '1': '00' },
      '11': { '0': '10', '1': '10' },
    });
    expect(allShortestSequences(m.fsm, '00', '11')).toEqual([['1', '1']]);
    expect(s2).toContain('**Moore**');
    expect(s2).toContain('**A = 1, 1**');

    const a = analyzeSequential(examNet);
    expect(allShortestSequences(a.fsm, '01', '00')).toEqual([['0', '0']]);
    expect(s3).toContain('**A = 0, 0**');
  });
});
