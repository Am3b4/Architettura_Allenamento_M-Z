import { describe, expect, it } from 'vitest';
import { fromPatterns, matchesFunction, parseBool } from './bool';
import {
  checkMinimal,
  compareCost,
  costOfPatterns,
  minimizePos,
  minimizeSop,
  patternCovers,
  primeImplicants,
} from './minimize';
import type { BoolExpr, BoolFunction } from './types';

function p(src: string): BoolExpr {
  const r = parseBool(src);
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NAMES = ['a', 'b', 'c', 'd', 'e', 'f'];

function randomFunction(r: () => number, n: number, pOn: number, pDc: number): BoolFunction {
  const on: number[] = [];
  const dc: number[] = [];
  for (let i = 0; i < 1 << n; i++) {
    const x = r();
    if (x < pOn) on.push(i);
    else if (x < pOn + pDc) dc.push(i);
  }
  return { vars: NAMES.slice(0, n), on, dc };
}

/** Brute force: all minimum-cost covers among subsets of the prime implicants. */
function bruteForce(primes: string[], targets: number[]): { best: string[][] } {
  let bestT = Infinity;
  let bestL = Infinity;
  let best: string[][] = [];
  for (let mask = 0; mask < 1 << primes.length; mask++) {
    const chosen = primes.filter((_, i) => (mask >> i) & 1);
    if (!targets.every((t) => chosen.some((q) => patternCovers(q, t)))) continue;
    const c = costOfPatterns(chosen);
    if (c.terms < bestT || (c.terms === bestT && c.literals < bestL)) {
      bestT = c.terms;
      bestL = c.literals;
      best = [chosen];
    } else if (c.terms === bestT && c.literals === bestL) best.push(chosen);
  }
  return { best };
}

const key = (sols: string[][]): string[] => sols.map((s) => [...s].sort().join('|')).sort();

describe('minimizeSop known cases', () => {
  it("Σm(0,2,5,7,8,10,13,15) on 4 variables = b'd' + bd", () => {
    const f = { vars: ['a', 'b', 'c', 'd'], on: [0, 2, 5, 7, 8, 10, 13, 15], dc: [] };
    const r = minimizeSop(f);
    expect(r.solutions).toEqual([['-0-0', '-1-1']]);
    expect(r.essential).toEqual(['-0-0', '-1-1']);
    expect(r.cost).toEqual({ terms: 2, literals: 4 });
    expect(r.steps.length).toBeGreaterThan(0);
  });

  it('Σm(0,1,2,5,6,7) has two minimal solutions', () => {
    const f = { vars: ['a', 'b', 'c'], on: [0, 1, 2, 5, 6, 7], dc: [] };
    const r = minimizeSop(f);
    expect(r.primes).toHaveLength(6);
    expect(r.essential).toEqual([]);
    expect(r.solutions).toHaveLength(2);
    expect(r.cost).toEqual({ terms: 3, literals: 6 });
    expect(key(r.solutions)).toEqual(
      key([
        ['00-', '-10', '1-1'],
        ['0-0', '-01', '11-'],
      ]),
    );
  });

  it("uses don't cares", () => {
    // Σm(1,3,7) + d(5) on 3 vars → c
    const r = minimizeSop({ vars: ['a', 'b', 'c'], on: [1, 3, 7], dc: [5] });
    expect(r.solutions).toEqual([['--1']]);
    // dc-only primes are dropped
    expect(primeImplicants({ vars: ['a', 'b'], on: [0], dc: [3] })).toEqual(['00']);
  });

  it('handles constant functions', () => {
    const zero = minimizeSop({ vars: ['a', 'b'], on: [], dc: [1] });
    expect(zero.solutions).toEqual([[]]);
    expect(zero.cost).toEqual({ terms: 0, literals: 0 });
    const one = minimizeSop({ vars: ['a', 'b'], on: [0, 1, 2, 3], dc: [] });
    expect(one.solutions).toEqual([['--']]);
    expect(one.cost).toEqual({ terms: 1, literals: 0 });
    expect(minimizePos({ vars: ['a', 'b'], on: [0, 1, 2, 3], dc: [] }).solutions).toEqual([[]]);
    expect(minimizePos({ vars: ['a', 'b'], on: [], dc: [] }).solutions).toEqual([['--']]);
  });
});

describe('minimizePos', () => {
  it('uses the zero-cube convention', () => {
    const f = { vars: ['a', 'b', 'c'], on: [0, 2, 3, 4, 5, 7], dc: [] };
    const r = minimizePos(f);
    const e = fromPatterns(r.solutions[0]!, f.vars, 'pos');
    expect(matchesFunction(e, f).equivalent).toBe(true);
    // zeros 1 and 6: clauses (a + b + c') and (a' + b' + c)
    expect(r.solutions).toEqual([['001', '110']]);
  });

  it('Σm(0,2,5,7,8,10,13,15) as POS', () => {
    const f = { vars: ['a', 'b', 'c', 'd'], on: [0, 2, 5, 7, 8, 10, 13, 15], dc: [] };
    const r = minimizePos(f);
    expect(r.cost.terms).toBe(2);
    expect(matchesFunction(fromPatterns(r.solutions[0]!, f.vars, 'pos'), f).equivalent).toBe(true);
    // zeros: 1,3,4,6,9,11,12,14 → clauses (b + d')(b' + d) i.e. cubes -0-1 and -1-0
    expect(r.solutions).toEqual([['-0-1', '-1-0']]);
  });
});

describe('properties on random functions', () => {
  it('every solution is equivalent to f on the care set (up to 6 variables)', () => {
    const r = rng(2024);
    for (let it = 0; it < 120; it++) {
      const n = 2 + (it % 5);
      const f = randomFunction(r, n, 0.2 + r() * 0.5, r() * 0.2);
      for (const form of ['sop', 'pos'] as const) {
        const res = form === 'sop' ? minimizeSop(f) : minimizePos(f);
        expect(res.solutions.length).toBeGreaterThan(0);
        for (const s of res.solutions) {
          expect(matchesFunction(fromPatterns(s, f.vars, form), f).equivalent).toBe(true);
          expect(compareCost(costOfPatterns(s), res.cost)).toBe(0);
        }
        // every solution contains all essential primes and only primes
        for (const s of res.solutions) {
          for (const e of res.essential) expect(s).toContain(e);
          for (const q of s) expect(res.primes).toContain(q);
        }
      }
    }
  });

  it('matches brute force on ≤ 4 variables, including all alternative solutions', () => {
    const r = rng(99);
    for (let it = 0; it < 150; it++) {
      const n = 2 + (it % 3);
      const f = randomFunction(r, n, 0.2 + r() * 0.5, r() * 0.25);
      const res = minimizeSop(f);
      const dcSet = new Set(f.dc);
      const care = f.on.filter((m) => !dcSet.has(m));
      const primes = primeImplicants(f);
      if (primes.length > 14) continue;
      const bf = bruteForce(primes, care);
      expect(key(res.solutions), JSON.stringify(f)).toEqual(key(bf.best));
    }
  });

  it('is fast on 6 variables (< 200 ms each)', () => {
    const r = rng(5);
    let worst = 0;
    for (let it = 0; it < 40; it++) {
      const f = randomFunction(r, 6, 0.25 + r() * 0.4, it % 2 ? 0.1 : 0);
      for (const fn of [minimizeSop, minimizePos]) {
        const t0 = performance.now();
        fn(f);
        worst = Math.max(worst, performance.now() - t0);
      }
    }
    expect(worst).toBeLessThan(200);
  });
});

describe('checkMinimal (UAC-ENG-8)', () => {
  const f = { vars: ['a', 'b', 'c'], on: [0, 1, 2, 5, 6, 7], dc: [] };

  it('accepts every minimal alternative', () => {
    for (const s of ["a'b' + bc' + ac", "a'c' + b'c + ab"]) {
      const r = checkMinimal(p(s), f, 'sop');
      expect(r).toMatchObject({
        equivalent: true,
        isForm: true,
        minimal: true,
        nonPrime: [],
        redundant: [],
      });
    }
  });

  it('flags non-minimal, non-prime and redundant terms', () => {
    const r = checkMinimal(p("a'b'c' + a'b'c + bc' + ac"), f, 'sop');
    expect(r.equivalent).toBe(true);
    expect(r.minimal).toBe(false);
    expect(r.nonPrime).toEqual(['000', '001']);
    expect(r.cost).toEqual({ terms: 4, literals: 10 });
    expect(r.minCost).toEqual({ terms: 3, literals: 6 });
    const red = checkMinimal(p("a'b' + bc' + ac + a'c'"), f, 'sop');
    expect(red.redundant).toContain('0-0');
    expect(red.minimal).toBe(false);
  });

  it('reports differences and non-form expressions', () => {
    const wrong = checkMinimal(p("a'b' + bc'"), f, 'sop');
    expect(wrong.equivalent).toBe(false);
    expect(wrong.differences).toEqual([5, 7]);
    expect(wrong.minimal).toBe(false);
    const notForm = checkMinimal(p("(a'+c)(b + c')"), f, 'sop');
    expect(notForm.isForm).toBe(false);
    expect(notForm.minimal).toBe(false);
  });

  it("checks POS and don't cares", () => {
    const g = { vars: ['a', 'b', 'c'], on: [1, 3, 7], dc: [5] };
    expect(checkMinimal(p('c'), g, 'sop').minimal).toBe(true);
    expect(checkMinimal(p("a'c + ac"), g, 'sop').minimal).toBe(false);
    expect(checkMinimal(p('c'), g, 'pos').minimal).toBe(true);
    const h = { vars: ['a', 'b', 'c', 'd'], on: [0, 2, 5, 7, 8, 10, 13, 15], dc: [] };
    expect(checkMinimal(p("(b + d')(b' + d)"), h, 'pos').minimal).toBe(true);
    expect(checkMinimal(p("b'd' + bd"), h, 'pos').isForm).toBe(false);
  });

  it('handles many repeated terms in linear time', () => {
    const terms = Array.from({ length: 400 }, () => 'ab').join(' + ');
    const t0 = performance.now();
    const r = checkMinimal(p(terms), { vars: ['a', 'b'], on: [3], dc: [] }, 'sop');
    expect(r.minimal).toBe(false);
    expect(r.redundant).toHaveLength(400);
    expect(performance.now() - t0).toBeLessThan(100);
  });
});
