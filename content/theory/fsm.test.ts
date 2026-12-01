import { describe, expect, it } from 'vitest';
import { fsmEquivalent, mooreToMealy, reachableStates, simulateFsm } from '../../src/engine/fsm';
import type { MealyFsm, MooreFsm } from '../../src/engine/types';
import md from './fsm.md?raw';

const row = (...c: (string | number)[]) => `| ${c.join(' | ')} |`;

// Riconoscitore di "a b a" (a=00, b=01, c=10), Mealy
const A = '00';
const B = '01';
const C = '10';
const IN3 = [A, B, C];
const mealy: MealyFsm = {
  kind: 'mealy',
  states: ['S0', 'S1', 'S2'],
  inputs: IN3,
  initial: 'S0',
  next: {
    S0: { [A]: 'S1', [B]: 'S0', [C]: 'S0' },
    S1: { [A]: 'S1', [B]: 'S2', [C]: 'S0' },
    S2: { [A]: 'S1', [B]: 'S0', [C]: 'S0' },
  },
  output: {
    S0: { [A]: '0', [B]: '0', [C]: '0' },
    S1: { [A]: '0', [B]: '0', [C]: '0' },
    S2: { [A]: '1', [B]: '0', [C]: '0' },
  },
};
const moore: MooreFsm = {
  kind: 'moore',
  states: ['M0', 'M1', 'M2', 'M3'],
  inputs: IN3,
  initial: 'M0',
  next: {
    M0: { [A]: 'M1', [B]: 'M0', [C]: 'M0' },
    M1: { [A]: 'M1', [B]: 'M2', [C]: 'M0' },
    M2: { [A]: 'M3', [B]: 'M0', [C]: 'M0' },
    M3: { [A]: 'M1', [B]: 'M2', [C]: 'M0' },
  },
  output: { M0: '0', M1: '0', M2: '0', M3: '1' },
};

// Automa a 6 stati e riduzione
const IN2 = ['0', '1'];
const mk = (spec: Record<string, [string, string, string, string]>): MealyFsm => ({
  kind: 'mealy',
  states: Object.keys(spec),
  inputs: IN2,
  initial: Object.keys(spec)[0]!,
  next: Object.fromEntries(Object.entries(spec).map(([s, v]) => [s, { '0': v[0], '1': v[2] }])),
  output: Object.fromEntries(Object.entries(spec).map(([s, v]) => [s, { '0': v[1], '1': v[3] }])),
});
// [stato futuro con 0, uscita con 0, stato futuro con 1, uscita con 1]
const big = mk({
  A: ['B', '0', 'C', '0'],
  B: ['A', '0', 'D', '1'],
  C: ['E', '1', 'C', '0'],
  D: ['F', '0', 'A', '0'],
  E: ['F', '0', 'C', '0'],
  F: ['E', '0', 'D', '1'],
});
const red = mk({
  AE: ['BF', '0', 'C', '0'],
  BF: ['AE', '0', 'D', '1'],
  C: ['AE', '1', 'C', '0'],
  D: ['BF', '0', 'AE', '0'],
});
const withInit = <T extends MealyFsm | MooreFsm>(f: T, s: string): T => ({ ...f, initial: s });

describe('fsm (valori verificati col motore)', () => {
  it('Mealy: tabella e sequenza di prova', () => {
    for (const s of mealy.states) {
      const cells = IN3.map((i) => `${mealy.next[s]![i]} / ${mealy.output[s]![i]}`);
      expect(md, s).toContain(row(s, ...cells));
    }
    const seq = [A, B, A, B, A, C, A, B, A];
    const r = simulateFsm(mealy, 'S0', seq);
    expect(r.states.join(' ')).toBe('S0 S1 S2 S1 S2 S1 S0 S1 S2 S1');
    expect(r.outputs.join(' ')).toBe('0 0 1 0 1 0 0 0 1');
    expect(md).toContain('`S0 S1 S2 S1 S2 S1 S0 S1 S2 S1`');
    expect(md).toContain('`0 0 1 0 1 0 0 0 1`');
    // una sola occorrenza di "aba" non sovrapposta, e due sovrapposte
    expect(simulateFsm(mealy, 'S0', [A, B, A]).outputs.join('')).toBe('001');
    expect(simulateFsm(mealy, 'S0', [A, B, A, B, A]).outputs.join('')).toBe('00101');
    expect(simulateFsm(mealy, 'S0', [A, B, B, A]).outputs.join('')).toBe('0000');
  });

  it('Moore: tabella, sequenza di prova, equivalenza con il Mealy', () => {
    for (const s of moore.states) {
      const cells = IN3.map((i) => moore.next[s]![i]!);
      expect(md, s).toContain(row(s, ...cells, moore.output[s]!));
    }
    const seq = [A, B, A, B, A, C, A, B, A];
    const r = simulateFsm(moore, 'M0', seq);
    expect(r.states.join(' ')).toBe('M0 M1 M2 M3 M2 M3 M0 M1 M2 M3');
    expect(r.outputs.join(' ')).toBe('0 0 0 1 0 1 0 0 0 1');
    expect(md).toContain('`M0 M1 M2 M3 M2 M3 M0 M1 M2 M3`');
    expect(md).toContain('`0 0 0 1 0 1 0 0 0 1`');
    // uscita Moore = uscita Mealy preceduta dallo 0 iniziale
    const rm = simulateFsm(mealy, 'S0', seq).outputs;
    expect(r.outputs.slice(1)).toEqual(rm);
    expect(r.outputs[0]).toBe('0');
    expect(fsmEquivalent(mealy, moore).equivalent).toBe(true);
    expect(fsmEquivalent(moore, mealy).equivalent).toBe(true);
    expect(fsmEquivalent(mooreToMealy(moore), mealy).equivalent).toBe(true);
  });

  it('Mealy → Moore: lo sdoppiamento è necessario', () => {
    // uscite degli archi entranti in ciascuno stato del Mealy
    const entering: Record<string, Set<string>> = { S0: new Set(), S1: new Set(), S2: new Set() };
    for (const s of mealy.states)
      for (const i of IN3) entering[mealy.next[s]![i]!]!.add(mealy.output[s]![i]!);
    expect([...entering['S0']!]).toEqual(['0']);
    expect([...entering['S1']!].sort()).toEqual(['0', '1']);
    expect([...entering['S2']!]).toEqual(['0']);
    // un Moore a 3 stati (senza sdoppiare S1) non è equivalente
    const bad: MooreFsm = {
      kind: 'moore',
      states: ['S0', 'S1', 'S2'],
      inputs: IN3,
      initial: 'S0',
      next: mealy.next,
      output: { S0: '0', S1: '0', S2: '0' },
    };
    expect(fsmEquivalent(bad, mealy).equivalent).toBe(false);
    const bad2: MooreFsm = { ...bad, output: { S0: '0', S1: '1', S2: '0' } };
    expect(fsmEquivalent(bad2, mealy).equivalent).toBe(false);
  });

  it('minimizzazione: tabelle, classi di equivalenza e minimalità', () => {
    for (const s of big.states) {
      const cells = IN2.map((i) => `${big.next[s]![i]} / ${big.output[s]![i]}`);
      expect(md, s).toContain(row(s, ...cells));
    }
    for (const s of red.states) {
      const cells = IN2.map((i) => `${red.next[s]![i]} / ${red.output[s]![i]}`);
      expect(md, s).toContain(row(s, ...cells));
    }
    expect(reachableStates(big, 'A').sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    // equivalenza dell'originale e del ridotto
    expect(fsmEquivalent(big, red).equivalent).toBe(true);
    // classi: A~E, B~F; tutte le altre coppie distinguibili
    const eqv = (x: string, y: string) =>
      fsmEquivalent(withInit(big, x), withInit(big, y)).equivalent;
    const pairs: string[][] = [];
    for (let i = 0; i < 6; i++)
      for (let j = i + 1; j < 6; j++) pairs.push([big.states[i]!, big.states[j]!]);
    const equal = pairs.filter(([x, y]) => eqv(x!, y!)).map((p) => p.join(''));
    expect(equal.sort()).toEqual(['AE', 'BF']);
    // minimalità dell'automa ridotto: tutte le coppie distinguibili
    for (let i = 0; i < 4; i++)
      for (let j = i + 1; j < 4; j++) {
        const x = red.states[i]!;
        const y = red.states[j]!;
        expect(fsmEquivalent(withInit(red, x), withInit(red, y)).equivalent, `${x} ${y}`).toBe(
          false,
        );
      }
    // sequenza campione
    const seq = ['0', '1', '1', '0', '1'];
    expect(simulateFsm(big, 'A', seq).outputs.join(' ')).toBe('0 1 0 0 1');
    expect(simulateFsm(red, 'AE', seq).outputs.join(' ')).toBe('0 1 0 0 1');
    expect(md).toContain('`0 1 0 0 1`');
  });

  it('partizioni dell’esempio: P0 e P1 calcolate dal motore a coppie', () => {
    // P0: stessa uscita per ogni ingresso
    const sig = (s: string) => IN2.map((i) => big.output[s]![i]).join('');
    const blocks = new Map<string, string[]>();
    for (const s of big.states) blocks.set(sig(s), [...(blocks.get(sig(s)) ?? []), s]);
    expect([...blocks.values()].map((b) => b.join('')).sort()).toEqual(['ADE', 'BF', 'C']);
    // D è distinguibile da A (e da E) con la sola sequenza "1" seguita da un'uscita
    const eqv = (x: string, y: string) =>
      fsmEquivalent(withInit(big, x), withInit(big, y)).equivalent;
    expect(eqv('A', 'D')).toBe(false);
    expect(eqv('E', 'D')).toBe(false);
    expect(eqv('A', 'E')).toBe(true);
    expect(eqv('B', 'F')).toBe(true);
    // C è distinguibile con il primo 0
    expect(big.output['C']!['0']).toBe('1');
  });
});
