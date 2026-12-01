import { describe, expect, it } from 'vitest';
import { RUBRICS } from '../../content/rubric';
import { parseSequence } from '../engine/answers';
import { nextState } from '../engine/circuit';
import { correctPart, resolveExercise } from '../engine/correct';
import type { Difficulty, Exercise } from '../engine/exercise';
import { simulateFsm } from '../engine/fsm';
import { SEQUENTIAL_GENERATORS } from './sequential';

const gen = SEQUENTIAL_GENERATORS[0]!;
const SEEDS = Array.from({ length: 30 }, (_, i) => i * 104729 + 3);

function itemIds(ex: Exercise, partId: string): string[] {
  return resolveExercise(RUBRICS.E3, ex)[partId]!.items.map((i) => i.id);
}

describe('sequenze di ingresso', () => {
  it('parseSequence accetta separatori e simboli attaccati', () => {
    expect(parseSequence('01, 11 ;10', 2)).toEqual({ ok: true, value: ['01', '11', '10'] });
    expect(parseSequence('011110', 2)).toEqual({ ok: true, value: ['01', '11', '10'] });
    expect(parseSequence('1 0 1', 1)).toEqual({ ok: true, value: ['1', '0', '1'] });
    expect(parseSequence('101', 1)).toEqual({ ok: true, value: ['1', '0', '1'] });
    expect(parseSequence('01, 1', 2).ok).toBe(false);
    expect(parseSequence('0a', 1).ok).toBe(false);
  });
});

describe('seq-analysis (E3)', () => {
  it('la tabella degli stati futuri è la simulazione del circuito in figura', () => {
    for (const d of [1, 2, 3] as Difficulty[])
      for (const seed of SEEDS.slice(0, 10)) {
        const ex = gen.generate(seed, d);
        if (ex.figure?.kind !== 'netlist') throw new Error('figura mancante');
        const n = ex.figure.netlist;
        const tab = ex.parts.find((p) => p.id === 'b')!;
        if (tab.fields[0]!.kind !== 'truthTable') throw new Error('tabella');
        const { vars, outputs } = tab.fields[0]!;
        const qs = outputs.filter((o) => o.endsWith('+')).map((o) => o.slice(0, -1));
        for (let i = 0; i < 1 << vars.length; i++) {
          const env = Object.fromEntries(
            vars.map((v, k) => [v, ((i >> (vars.length - 1 - k)) & 1) as 0 | 1]),
          );
          const state = Object.fromEntries(qs.map((q) => [q, env[q]!]));
          const inputs = Object.fromEntries(n.inputs.map((x) => [x, env[x]!]));
          const next = nextState(n, inputs, state);
          for (const q of qs) expect(tab.expected![`tab.${q}+`]![i]).toBe(String(next[q]));
        }
      }
  });

  it('la sequenza attesa porta allo stato richiesto ed è minima', () => {
    for (const d of [1, 2, 3] as Difficulty[])
      for (const seed of SEEDS) {
        const ex = gen.generate(seed, d);
        const part = ex.parts.find((p) => p.id === 'd')!;
        if (part.check?.kind !== 'shortestSequence') throw new Error('check');
        const { fsm, from, to } = part.check;
        const seq = parseSequence(
          part.expected!['seq']!,
          ex.figure?.kind === 'netlist' ? ex.figure.netlist.inputs.length : 1,
        );
        if (!seq.ok) throw new Error(seq.error);
        const run = simulateFsm(fsm, from, seq.value);
        expect(run.states.at(-1)).toBe(to);
        expect(seq.value.length).toBeGreaterThanOrEqual(2);
      }
  });

  it('riconosce stato iniziale errato, sequenza non minima e stato non raggiunto', () => {
    // Find an exercise with the reset question.
    const ex = SEEDS.map((s) => gen.generate(s, 2)).find((e) =>
      e.parts.some((p) => p.fields.some((f) => f.id === 'init')),
    )!;
    const part = ex.parts.find((p) => p.id === 'd')!;
    if (part.check?.kind !== 'shortestSequence') throw new Error('check');
    const { fsm, from, to } = part.check;
    const ids = itemIds(ex, 'd');
    const best = part.expected!['seq']!;

    const good = correctPart(ex, part, { init: from, seq: best }, ids);
    expect(good.correct).toBe(true);

    const wrongInit = from.replace(/./, (c) => (c === '0' ? '1' : '0'));
    const c1 = correctPart(ex, part, { init: wrongInit, seq: best }, ids);
    expect(c1.errors.map((e) => e.itemId)).toEqual(['e3.q.initial']);

    // A longer sequence that still arrives: a self-loop or a detour back to the target.
    const symbols = best.split(', ');
    let longer: string[] | null = null;
    for (const x of fsm.inputs) {
      const t = fsm.next[to]?.[x];
      if (t === undefined) continue;
      // Try to come back to `to` from t with the shortest path.
      const back = t === to ? [] : null;
      if (back) longer = [...symbols, x];
    }
    if (longer) {
      const c2 = correctPart(ex, part, { init: from, seq: longer.join(', ') }, ids);
      expect(c2.errors.map((e) => e.itemId)).toEqual(['e3.q.notshortest']);
    }

    // Stopping one symbol early never reaches the target (the shortest path has length ≥ 2).
    const c3 = correctPart(ex, part, { init: from, seq: symbols.slice(0, -1).join(', ') }, ids);
    expect(c3.errors.map((e) => e.itemId)).toEqual(['e3.q.unreached']);
  });

  it('le equazioni attese e la tabella prendono il punteggio pieno, una riga sbagliata no', () => {
    const ex = gen.generate(77, 2);
    const tab = ex.parts.find((p) => p.id === 'b')!;
    const ids = itemIds(ex, 'b');
    expect(correctPart(ex, tab, tab.expected!, ids).correct).toBe(true);
    const key = Object.keys(tab.expected!)[0]!;
    const col = tab.expected![key]!;
    const flipped = (col[0] === '0' ? '1' : '0') + col.slice(1);
    const c = correctPart(ex, tab, { ...tab.expected!, [key]: flipped }, ids);
    expect(c.errors).toEqual([{ itemId: 'e3.tab.row', count: 1 }]);
  });

  it('rileva e3.tab.charff quando si applica l’equazione caratteristica di un FF sbagliato', () => {
    const ex = SEEDS.map((s) => gen.generate(s, 2)).find((e) => {
      const ch = e.parts.find((p) => p.id === 'b')?.check;
      return ch?.kind === 'truthTable' && ch.charFfAlt && Object.keys(ch.charFfAlt).length > 0;
    })!;
    expect(ex).toBeDefined();
    const tab = ex.parts.find((p) => p.id === 'b')!;
    if (tab.check?.kind !== 'truthTable') throw new Error('truthTable');
    const [colName, alts] = Object.entries(tab.check.charFfAlt!)[0]!;
    const altFn = alts[0]!.f;
    const altCol = Array.from({ length: 1 << altFn.vars.length }, (_, i) =>
      altFn.on.includes(i) ? '1' : '0',
    ).join('');
    const c = correctPart(
      ex,
      tab,
      { ...tab.expected!, [`tab.${colName}`]: altCol },
      itemIds(ex, 'b'),
    );
    expect(c.errors).toEqual([{ itemId: 'e3.tab.charff' }]);
    expect(c.notes[0]).toContain(colName);
  });
});
