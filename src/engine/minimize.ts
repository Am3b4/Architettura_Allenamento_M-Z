// Two-level minimization: Quine-McCluskey prime implicants + exact minimum cover
// (branch & bound enumerating ALL minimum-cost covers). Pure TypeScript, no UI/DOM.
// Cost order: number of terms first, then number of literals.

import { costForm, cost as genericCost, matchesFunction, toPatterns } from './bool';
import type { BoolExpr, BoolFunction, Cost, Pattern, Step } from './types';

export interface MinimizeResult {
  primes: Pattern[];
  essential: Pattern[];
  /** All minimum-cost covers (each sorted), in deterministic order. */
  solutions: Pattern[][];
  cost: Cost;
  steps: Step[];
}

export function compareCost(a: Cost, b: Cost): number {
  return a.terms !== b.terms ? a.terms - b.terms : a.literals - b.literals;
}

export function patternLiterals(p: Pattern): number {
  let c = 0;
  for (const ch of p) if (ch !== '-') c++;
  return c;
}

export function costOfPatterns(ps: Pattern[]): Cost {
  return { terms: ps.length, literals: ps.reduce((s, p) => s + patternLiterals(p), 0) };
}

function bits(m: number, n: number): string {
  return n === 0 ? '' : m.toString(2).padStart(n, '0');
}

/** True if the cube `p` contains minterm m (MSB-first pattern). */
export function patternCovers(p: Pattern, m: number): boolean {
  const n = p.length;
  for (let i = 0; i < n; i++) {
    if (p[i] === '-') continue;
    if (((m >> (n - 1 - i)) & 1) !== (p[i] === '1' ? 1 : 0)) return false;
  }
  return true;
}

const MAX_MINIMIZE_VARS = 12;

function coveredMinterms(p: Pattern): number[] {
  if (p.length > MAX_MINIMIZE_VARS) {
    throw new RangeError(`Troppi ingressi per la minimizzazione (massimo ${MAX_MINIMIZE_VARS}).`);
  }
  const out: number[] = [];
  for (let m = 0; m < 1 << p.length; m++) if (patternCovers(p, m)) out.push(m);
  return out;
}

const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Core on a set of target minterms `on` with don't cares `dc` over n variables. */
function primesOf(n: number, on: number[], dc: number[]): Pattern[] {
  if (on.length === 0) return [];
  let current = new Set<string>([...on, ...dc].map((m) => bits(m, n)));
  const primes: string[] = [];
  while (current.size > 0) {
    const used = new Set<string>();
    const next = new Set<string>();
    for (const p of current) {
      for (let i = 0; i < n; i++) {
        if (p[i] !== '0') continue;
        const q = p.slice(0, i) + '1' + p.slice(i + 1);
        if (current.has(q)) {
          next.add(p.slice(0, i) + '-' + p.slice(i + 1));
          used.add(p);
          used.add(q);
        }
      }
    }
    for (const p of current) if (!used.has(p)) primes.push(p);
    current = next;
  }
  const onSet = new Set(on);
  return primes.filter((p) => coveredMinterms(p).some((m) => onSet.has(m))).sort(cmpStr);
}

function popcount(x: bigint): number {
  let c = 0;
  while (x > 0n) {
    if (x & 1n) c++;
    x >>= 1n;
  }
  return c;
}

function minimizeCore(n: number, on: number[], dc: number[], zeroLabel: string): MinimizeResult {
  if (n > MAX_MINIMIZE_VARS) {
    throw new RangeError(`Troppi ingressi per la minimizzazione (massimo ${MAX_MINIMIZE_VARS}).`);
  }
  const dcSet = new Set(dc);
  const care = [...new Set(on)].filter((m) => !dcSet.has(m)).sort((a, b) => a - b);
  // `on` wins over `dc` only if not listed as don't care; canonical callers keep them disjoint.
  const primes = primesOf(
    n,
    care,
    dc.filter((d) => !care.includes(d)),
  );
  const steps: Step[] = [];
  steps.push({
    label: `Implicanti primi (${zeroLabel})`,
    value: primes.length ? primes.join(', ') : 'nessuno',
  });

  const M = care.length;
  const P = primes.length;
  const cover: bigint[] = primes.map((p) => {
    let mask = 0n;
    care.forEach((m, j) => {
      if (patternCovers(p, m)) mask |= 1n << BigInt(j);
    });
    return mask;
  });
  const cand: bigint[] = care.map((_, j) => {
    let mask = 0n;
    for (let k = 0; k < P; k++) if ((cover[k]! >> BigInt(j)) & 1n) mask |= 1n << BigInt(k);
    return mask;
  });

  // Essential primes: sole cover of some care minterm.
  const essIdx = new Set<number>();
  for (let j = 0; j < M; j++) {
    if (popcount(cand[j]!) === 1) {
      for (let k = 0; k < P; k++) if ((cand[j]! >> BigInt(k)) & 1n) essIdx.add(k);
    }
  }
  const essential = [...essIdx].sort((a, b) => a - b).map((k) => primes[k]!);
  steps.push({
    label: 'Implicanti primi essenziali',
    value: essential.length ? essential.join(', ') : 'nessuno',
  });

  let unc = M === 0 ? 0n : (1n << BigInt(M)) - 1n;
  let baseLits = 0;
  for (const k of essIdx) {
    unc &= ~cover[k]!;
    baseLits += patternLiterals(primes[k]!);
  }
  const baseTerms = essIdx.size;

  let bestT = Infinity;
  let bestL = Infinity;
  let found: number[][] = [];
  const search = (u: bigint, banned: bigint, chosen: number[], lits: number): void => {
    if (u === 0n) {
      const t = baseTerms + chosen.length;
      const l = baseLits + lits;
      if (t < bestT || (t === bestT && l < bestL)) {
        bestT = t;
        bestL = l;
        found = [chosen.slice()];
      } else if (t === bestT && l === bestL) found.push(chosen.slice());
      return;
    }
    // lower bound: greedy set of pairwise "independent" minterms
    let lb = 0;
    let union = 0n;
    let pick = -1;
    let pickCount = Infinity;
    for (let j = 0; j < M; j++) {
      if (!((u >> BigInt(j)) & 1n)) continue;
      const c = cand[j]! & ~banned;
      if (c === 0n) return;
      const pc = popcount(c);
      if (pc < pickCount) {
        pickCount = pc;
        pick = j;
      }
      if ((c & union) === 0n) {
        lb++;
        union |= c;
      }
    }
    const needed = baseTerms + chosen.length + lb;
    if (needed > bestT || (needed === bestT && baseLits + lits > bestL)) return;
    const options: number[] = [];
    const c = cand[pick]! & ~banned;
    for (let k = 0; k < P; k++) if ((c >> BigInt(k)) & 1n) options.push(k);
    // try larger cubes first (better upper bound early)
    options.sort((a, b) => patternLiterals(primes[a]!) - patternLiterals(primes[b]!) || a - b);
    let ban = banned;
    for (const k of options) {
      chosen.push(k);
      search(u & ~cover[k]!, ban, chosen, lits + patternLiterals(primes[k]!));
      chosen.pop();
      ban |= 1n << BigInt(k);
    }
  };
  search(unc, 0n, [], 0);

  let solutions: Pattern[][];
  if (M === 0) {
    solutions = [[]];
  } else {
    solutions = found.map((ks) => [...essential, ...ks.map((k) => primes[k]!)].sort(cmpStr));
    solutions.sort((a, b) => cmpStr(a.join('|'), b.join('|')));
  }
  const best = solutions[0] ?? [];
  const c = costOfPatterns(best);
  steps.push({
    label: 'Coperture di costo minimo',
    value: String(solutions.length),
    note: `${c.terms} termini, ${c.literals} letterali`,
  });
  return { primes, essential, solutions, cost: c, steps };
}

/** All prime implicants of f (don't cares included in the combination, dc-only primes dropped). */
export function primeImplicants(f: BoolFunction): Pattern[] {
  const dcSet = new Set(f.dc);
  const on = f.on.filter((m) => !dcSet.has(m));
  return primesOf(f.vars.length, on, f.dc);
}

export function minimizeSop(f: BoolFunction): MinimizeResult {
  const dcSet = new Set(f.dc);
  return minimizeCore(
    f.vars.length,
    f.on.filter((m) => !dcSet.has(m)),
    f.dc,
    'cubi di uni',
  );
}

/** Minimize the zeros: patterns use the POS convention (cube of zeros of each sum term). */
export function minimizePos(f: BoolFunction): MinimizeResult {
  const n = f.vars.length;
  if (n > MAX_MINIMIZE_VARS) {
    throw new RangeError(`Troppi ingressi per la minimizzazione (massimo ${MAX_MINIMIZE_VARS}).`);
  }
  const on = new Set(f.on);
  const dc = new Set(f.dc);
  const zeros: number[] = [];
  for (let i = 0; i < 1 << n; i++) if (!on.has(i) && !dc.has(i)) zeros.push(i);
  return minimizeCore(n, zeros, [...dc], 'cubi di zeri');
}

export interface MinimalCheck {
  equivalent: boolean;
  differences: number[];
  isForm: boolean;
  cost: Cost;
  minCost: Cost;
  minimal: boolean;
  nonPrime: Pattern[];
  redundant: Pattern[];
}

/** Check a student's SOP/POS: equivalent on the care set and of minimum cost. */
export function checkMinimal(e: BoolExpr, f: BoolFunction, form: 'sop' | 'pos'): MinimalCheck {
  const m = matchesFunction(e, f);
  const min = form === 'sop' ? minimizeSop(f) : minimizePos(f);
  const formCost = costForm(e, form);
  const isForm = formCost !== null;
  const studentCost = formCost ?? genericCost(e);
  const patterns = toPatterns(e, f.vars, form);
  let nonPrime: Pattern[] = [];
  let redundant: Pattern[] = [];
  if (patterns) {
    const primes = new Set(min.primes);
    nonPrime = patterns.filter((p) => !primes.has(p));
    const n = f.vars.length;
    const on = new Set(f.on);
    const dc = new Set(f.dc);
    const targets: number[] = [];
    for (let i = 0; i < 1 << n; i++) {
      if (dc.has(i)) continue;
      if ((form === 'sop') === on.has(i)) targets.push(i);
    }
    const coverCount = new Int32Array(targets.length);
    for (const p of patterns) {
      for (let ti = 0; ti < targets.length; ti++) {
        if (patternCovers(p, targets[ti]!)) coverCount[ti]!++;
      }
    }
    redundant = patterns.filter((p) => {
      for (let ti = 0; ti < targets.length; ti++) {
        if (patternCovers(p, targets[ti]!) && coverCount[ti]! <= 1) return false;
      }
      return true;
    });
    // A term covering no target at all is redundant too (covered above: vacuously true).
  }
  const minimal = m.equivalent && isForm && compareCost(studentCost, min.cost) <= 0;
  return {
    equivalent: m.equivalent,
    differences: m.differences,
    isForm,
    cost: studentCost,
    minCost: min.cost,
    minimal,
    nonPrime,
    redundant,
  };
}
