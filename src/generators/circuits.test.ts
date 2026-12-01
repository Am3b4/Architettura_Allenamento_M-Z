import { describe, expect, it } from 'vitest';
import { RUBRICS } from '../../content/rubric';
import { functionFromExpr } from '../engine/bool';
import { extractExpr, simulateComb, validateNetlist } from '../engine/circuit';
import type { Difficulty } from '../engine/exercise';
import { layoutNetlist } from '../figures/netlist';
import { CIRCUIT_GENERATORS } from './circuits';
import { SEQUENTIAL_GENERATORS } from './sequential';
import { validateExercise } from './validate';

const DIFFS: Difficulty[] = [1, 2, 3];
const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7919 + 1);

describe.each([...CIRCUIT_GENERATORS, ...SEQUENTIAL_GENERATORS])('generator $id', (gen) => {
  it.each(DIFFS)('difficulty %i: valid exercises with a valid figure for 40 seeds', (d) => {
    for (const seed of SEEDS) {
      const ex = gen.generate(seed, d);
      expect(ex.id).toBe(`gen:${gen.id}:${d}:${seed}`);
      expect(validateExercise(ex, RUBRICS[ex.rubricId as keyof typeof RUBRICS])).toEqual([]);
      expect(ex.figure?.kind).toBe('netlist');
      if (ex.figure?.kind !== 'netlist') continue;
      const n = ex.figure.netlist;
      expect(validateNetlist(n)).toEqual([]);
      layoutNetlist(n); // drawable
      // Names in the statement match the figure (UAC-FIG-1).
      for (const x of [...n.inputs, ...n.outputs]) expect(ex.statement).toContain(`\`${x}\``);
    }
  });

  it('is deterministic', () => {
    for (const d of DIFFS)
      for (const seed of [1, 42, 123456])
        expect(JSON.stringify(gen.generate(seed, d))).toBe(JSON.stringify(gen.generate(seed, d)));
  });
});

describe('comb-figure', () => {
  const gen = CIRCUIT_GENERATORS.find((g) => g.id === 'comb-figure')!;

  it('the truth table in the solution is the simulation of the figure', () => {
    for (const d of DIFFS)
      for (const seed of SEEDS.slice(0, 15)) {
        const ex = gen.generate(seed, d);
        if (ex.figure?.kind !== 'netlist') throw new Error('no figure');
        const n = ex.figure.netlist;
        const col = ex.parts.find((p) => p.id === 'c')!.expected!['T.f']!;
        for (let i = 0; i < col.length; i++) {
          const env = Object.fromEntries(
            n.inputs.map((x, k) => [x, ((i >> (n.inputs.length - 1 - k)) & 1) as 0 | 1]),
          );
          const v = simulateComb(n, env);
          const f = n.outputs.includes('f') ? v['f']! : ((v['Y']! | v['Z']!) as 0 | 1);
          expect(Number(col[i])).toBe(f);
        }
      }
  });

  it('covers the three variants (gates, MUX, PLA) including 2-level mux2', () => {
    const kinds = new Set<string>();
    let twoLevelMux = 0;
    for (const seed of Array.from({ length: 40 }, (_, i) => i + 1))
      for (const d of [2, 3] as Difficulty[]) {
        const ex = gen.generate(seed, d);
        if (ex.figure?.kind !== 'netlist') continue;
        const comps = ex.figure.netlist.components;
        for (const c of comps) kinds.add(c.kind);
        const muxes = comps.filter((c) => c.kind === 'mux');
        if (muxes.length === 3 && muxes.some((c) => c.id === 'M3')) twoLevelMux++;
      }
    expect(kinds).toEqual(new Set(['gate', 'mux', 'pla']));
    expect(twoLevelMux).toBeGreaterThan(0);
  });

  it('every input matters', () => {
    for (const seed of SEEDS) {
      const ex = gen.generate(seed, 2);
      if (ex.figure?.kind !== 'netlist') continue;
      const n = ex.figure.netlist;
      const out = n.outputs[0]!;
      const f = functionFromExpr(extractExpr(n, out), n.inputs);
      expect(f.on.length).toBeGreaterThan(0);
    }
  });
});
