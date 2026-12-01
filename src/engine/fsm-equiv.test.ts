// UAC-ENG-13: equivalenza di automi con nomi e codifiche diversi e controesempio più corto.
import { describe, expect, it } from 'vitest';
import { fsmEquivalent, simulateFsm } from './fsm';
import type { Fsm } from './types';

function lcg(seed: number) {
  let s = seed;
  return (n: number) => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return (s >>> 16) % n;
  };
}

function randomFsm(r: (n: number) => number, kind: 'mealy' | 'moore', alphabet?: string[]): Fsm {
  const n = 2 + r(4);
  const inputs = alphabet ?? (r(2) ? ['0', '1'] : ['00', '01', '10', '11']);
  const states = Array.from({ length: n }, (_, i) => `s${i}`);
  const next: Record<string, Record<string, string>> = {};
  for (const s of states) next[s] = Object.fromEntries(inputs.map((x) => [x, states[r(n)]!]));
  const base = { states, inputs, initial: 's0', next };
  if (kind === 'moore')
    return { kind, ...base, output: Object.fromEntries(states.map((s) => [s, String(r(2))])) };
  const output: Record<string, Record<string, string>> = {};
  for (const s of states) output[s] = Object.fromEntries(inputs.map((x) => [x, String(r(2))]));
  return { kind, ...base, output };
}

/** Same automaton with states renamed (as a different encoding would do). */
function renamed(f: Fsm, r: (n: number) => number): Fsm {
  const codes = f.states.map((_, i) => i.toString(2).padStart(3, '0'));
  for (let i = codes.length - 1; i > 0; i--) {
    const j = r(i + 1);
    [codes[i], codes[j]] = [codes[j]!, codes[i]!];
  }
  const m = new Map(f.states.map((s, i) => [s, codes[i]!]));
  const next: Record<string, Record<string, string>> = {};
  for (const s of f.states)
    next[m.get(s)!] = Object.fromEntries(f.inputs.map((x) => [x, m.get(f.next[s]![x]!)!]));
  const states = [...f.states].reverse().map((s) => m.get(s)!);
  const base = { states, inputs: f.inputs, initial: m.get(f.initial!)!, next };
  if (f.kind === 'moore')
    return {
      kind: 'moore',
      ...base,
      output: Object.fromEntries(f.states.map((s) => [m.get(s)!, f.output[s]!])),
    };
  return {
    kind: 'mealy',
    ...base,
    output: Object.fromEntries(f.states.map((s) => [m.get(s)!, f.output[s]!])),
  };
}

/** Output sequence on `seq` (Mealy: per transition; Moore: per state, initial included). */
const outs = (f: Fsm, seq: string[]) => simulateFsm(f, f.initial!, seq).outputs.join(',');

/** Shortest distinguishing length by brute force over all sequences up to `max`. */
function bruteShortest(a: Fsm, b: Fsm, max: number): number | null {
  if (a.kind === 'moore' && b.kind === 'moore' && a.output[a.initial!] !== b.output[b.initial!])
    return 0;
  let level: string[][] = [[]];
  for (let len = 1; len <= max; len++) {
    level = level.flatMap((s) => a.inputs.map((x) => [...s, x]));
    if (level.some((s) => outs(a, s) !== outs(b, s))) return len;
  }
  return null;
}

describe('fsmEquivalent (UAC-ENG-13)', () => {
  it('stessi automi con nomi/codifiche diversi sono equivalenti', () => {
    const r = lcg(11);
    for (let t = 0; t < 150; t++) {
      const f = randomFsm(r, t % 2 ? 'mealy' : 'moore');
      expect(fsmEquivalent(f, renamed(f, r)).equivalent).toBe(true);
    }
  });

  it('se non equivalenti, il controesempio distingue ed è il più corto possibile', () => {
    const r = lcg(23);
    let found = 0;
    for (let t = 0; t < 300; t++) {
      const kind = t % 2 ? 'mealy' : 'moore';
      const a = randomFsm(r, kind);
      const b = renamed(randomFsm(r, kind, a.inputs), r);
      const res = fsmEquivalent(a, b);
      const brute = bruteShortest(a, b, a.inputs.length > 2 ? 4 : 7);
      if (res.equivalent) {
        expect(brute).toBeNull();
        continue;
      }
      found++;
      const seq = res.counterexample!;
      expect(seq.length).toBe(brute);
      expect(outs(a, seq)).not.toBe(outs(b, seq));
    }
    expect(found).toBeGreaterThan(50);
  });
});
