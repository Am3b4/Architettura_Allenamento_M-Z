import { describe, expect, it } from 'vitest';
import {
  canonical,
  checkOnly,
  cost,
  equivalent,
  evaluate,
  formatBool,
  fromPatterns,
  functionFromExpr,
  isPos,
  isSop,
  matchesFunction,
  parseBool,
  parseIndexList,
  toDisplay,
  toNand,
  toNor,
  toPatterns,
  truthTable,
  variables,
} from './bool';
import type { BoolExpr } from './types';

function p(src: string): BoolExpr {
  const r = parseBool(src);
  if (!r.ok) throw new Error(`${src}: ${r.error}`);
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

function randomExpr(r: () => number, vars: string[], depth: number): BoolExpr {
  if (depth === 0 || r() < 0.2) {
    const v: BoolExpr = { kind: 'var', name: vars[Math.floor(r() * vars.length)]! };
    return r() < 0.3 ? { kind: 'not', arg: v } : v;
  }
  const ops = ['and', 'or', 'xor', 'xnor', 'nand', 'nor', 'not'] as const;
  const op = ops[Math.floor(r() * ops.length)]!;
  if (op === 'not') return { kind: 'not', arg: randomExpr(r, vars, depth - 1) };
  const k = 1 + Math.floor(r() * 3);
  return { kind: op, args: Array.from({ length: k }, () => randomExpr(r, vars, depth - 1)) };
}

describe('parseBool', () => {
  it('parses juxtaposition and postfix NOT', () => {
    expect(formatBool(p("a'b + ab'"))).toBe("a'b + ab'");
    expect(formatBool(p("(a+b)'"))).toBe("(a + b)'");
    expect(p("ab'c")).toEqual({
      kind: 'and',
      args: [
        { kind: 'var', name: 'a' },
        { kind: 'not', arg: { kind: 'var', name: 'b' } },
        { kind: 'var', name: 'c' },
      ],
    });
  });

  it('accepts alternative symbols (UAC-ENG-7)', () => {
    const forms = [
      "a'b + ab'",
      '!a*b + a*~b',
      'a^b',
      'a⊕b',
      '¬a·b ∨ a∧¬b',
      'XOR(a,b)',
      '(!a&b)|(a&!b)',
      'a’b + ab’',
    ];
    for (const x of forms) {
      for (const y of forms) expect(equivalent(p(x), p(y)).equivalent).toBe(true);
    }
  });

  it('handles functions, brackets, multi-char variables and constants', () => {
    expect(variables(p('x1 Q0 + X1'))).toEqual(['Q0', 'X1', 'x1']);
    expect(evaluate(p('NAND(a,b)'), { a: 1, b: 1 })).toBe(0);
    expect(evaluate(p('nand(a)'), { a: 1 })).toBe(0);
    expect(evaluate(p('NAND(a,a)'), { a: 0 })).toBe(1);
    expect(evaluate(p('NOR(a,b,c)'), { a: 0, b: 0, c: 0 })).toBe(1);
    expect(evaluate(p('XNOR(a,b)'), { a: 1, b: 1 })).toBe(1);
    expect(evaluate(p('a ⊙ b'), { a: 1, b: 0 })).toBe(0);
    expect(evaluate(p('[a+b]c'), { a: 1, b: 0, c: 1 })).toBe(1);
    expect(evaluate(p('a1'), { a1: 1 })).toBe(1);
    expect(evaluate(p('a + 1'), { a: 0 })).toBe(1);
    expect(evaluate(p('NOT(a)'), { a: 0 })).toBe(1);
  });

  it('respects precedence NOT > AND > XOR > OR and flattens', () => {
    expect(equivalent(p('a + b ^ c d'), p('a + (b ^ (cd))')).equivalent).toBe(true);
    expect(p('a+b+c')).toEqual({
      kind: 'or',
      args: [
        { kind: 'var', name: 'a' },
        { kind: 'var', name: 'b' },
        { kind: 'var', name: 'c' },
      ],
    });
  });

  it('reports Italian errors with position', () => {
    for (const bad of ['', '(a+b', 'a+', 'a)', 'a $ b', '+a', '(a]', '12', 'AND()']) {
      const r = parseBool(bad);
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.error.length).toBeGreaterThan(3);
    }
    const r = parseBool('a + $');
    expect(!r.ok && r.position).toBe(4);
  });
});

describe('print', () => {
  it('formats and re-parses to an equivalent expression', () => {
    const r = rng(7);
    for (let i = 0; i < 300; i++) {
      const e = randomExpr(r, ['a', 'b', 'c'], 4);
      const back = p(formatBool(e));
      expect(equivalent(e, back, { vars: ['a', 'b', 'c'] }).equivalent, formatBool(e)).toBe(true);
    }
  });

  it('builds display trees with overlines', () => {
    expect(toDisplay(p("a'"))).toEqual([{ over: ['a'] }]);
    expect(toDisplay(p('NAND(a,b)'))).toEqual([{ over: ['ab'] }]);
    expect(toDisplay(p("a'b + ab'"))).toEqual([{ over: ['a'] }, 'b + a', { over: ['b'] }]);
    expect(toDisplay(p('NOR(a,b)'))).toEqual([{ over: ['a + b'] }]);
  });
});

describe('evaluation and equivalence', () => {
  it('orders variables and builds truth tables', () => {
    expect(variables(p('b + A + a + x10 + x2 + B'))).toEqual(['A', 'a', 'B', 'b', 'x2', 'x10']);
    expect(truthTable(p('a^b')).values).toEqual([0, 1, 1, 0]);
  });

  it('returns differing minterms and honours dc', () => {
    const r = equivalent(p('a+b'), p('a^b'));
    expect(r.differences).toEqual([3]);
    expect(equivalent(p('a+b'), p('a^b'), { dc: [3] }).equivalent).toBe(true);
    expect(equivalent(p('a'), p("a(b+b')"), { vars: ['a', 'b'] }).equivalent).toBe(true);
  });

  it('matchesFunction', () => {
    const f = { vars: ['a', 'b', 'c'], on: [1, 3], dc: [7] };
    expect(matchesFunction(p("a'bc"), f).equivalent).toBe(false);
    expect(matchesFunction(p("a'c + abc"), f).equivalent).toBe(true);
    expect(matchesFunction(p('c'), f).equivalent).toBe(false);
    expect(matchesFunction(p('c'), f).differences).toEqual([5]);
  });
});

describe('canonical forms and index lists', () => {
  it('computes minterms, maxterms and texts', () => {
    const f = { vars: ['a', 'b', 'c'], on: [1, 3, 5], dc: [7] };
    const c = canonical(f);
    expect(c.sopText).toBe('Σm(1,3,5) + d(7)');
    expect(c.posText).toBe('ΠM(0,2,4,6) + d(7)');
    expect(c.maxterms).toEqual([0, 2, 4, 6]);
    expect(matchesFunction(c.sop, f).equivalent).toBe(true);
    expect(matchesFunction(c.pos, f).equivalent).toBe(true);
    expect(canonical({ vars: ['a'], on: [], dc: [] }).sop).toEqual({ kind: 'const', value: 0 });
  });

  it('canonical forms are equivalent to the source expression', () => {
    const r = rng(3);
    for (let i = 0; i < 100; i++) {
      const e = randomExpr(r, ['a', 'b', 'c', 'd'], 4);
      const f = functionFromExpr(e, ['a', 'b', 'c', 'd']);
      const c = canonical(f);
      expect(equivalent(e, c.sop, { vars: f.vars }).equivalent).toBe(true);
      expect(equivalent(e, c.pos, { vars: f.vars }).equivalent).toBe(true);
    }
  });

  it('parses index lists', () => {
    const ok = (s: string) => {
      const r = parseIndexList(s);
      if (!r.ok) throw new Error(r.error);
      return r.value;
    };
    expect(ok('Σm(1,3,5)')).toEqual({ kind: 'sop', indices: [1, 3, 5], dc: [] });
    expect(ok('sum m(1, 3, 5)')).toEqual({ kind: 'sop', indices: [1, 3, 5], dc: [] });
    expect(ok('m(1,3,5) + d(2,4)')).toEqual({ kind: 'sop', indices: [1, 3, 5], dc: [2, 4] });
    expect(ok('1, 3, 5')).toEqual({ kind: 'unknown', indices: [1, 3, 5], dc: [] });
    expect(ok('ΠM(0,2)')).toEqual({ kind: 'pos', indices: [0, 2], dc: [] });
    expect(ok('PM(0,2) + dc(7)')).toEqual({ kind: 'pos', indices: [0, 2], dc: [7] });
    expect(ok('M(0,2)').kind).toBe('pos');
    expect(parseIndexList('Σm(1,x)').ok).toBe(false);
    expect(parseIndexList('ciao').ok).toBe(false);
    expect(parseIndexList('Σ M(1)').ok).toBe(false);
  });
});

describe('two-level forms', () => {
  it('detects SOP/POS and extracts patterns', () => {
    const vars = ['a', 'b', 'c'];
    expect(isSop(p("a'b + c"))).toBe(true);
    expect(isSop(p('(a+b)c'))).toBe(false);
    expect(isPos(p("(a'+b)(c)"))).toBe(true);
    expect(toPatterns(p("a'b + c"), vars, 'sop')).toEqual(['01-', '--1']);
    expect(toPatterns(p("(a'+b)(c)"), vars, 'pos')).toEqual(['10-', '--0']);
    expect(toPatterns(p("a a'"), vars, 'sop')).toBeNull();
    expect(toPatterns(p('d'), vars, 'sop')).toBeNull();
  });

  it('fromPatterns inverts toPatterns', () => {
    const vars = ['a', 'b', 'c'];
    const sop = fromPatterns(['01-', '--1'], vars, 'sop');
    expect(formatBool(sop)).toBe("a'b + c");
    const pos = fromPatterns(['10-', '--0'], vars, 'pos');
    expect(formatBool(pos)).toBe("(a' + b)c");
    expect(toPatterns(pos, vars, 'pos')).toEqual(['10-', '--0']);
    expect(fromPatterns([], vars, 'sop')).toEqual({ kind: 'const', value: 0 });
    expect(fromPatterns(['---'], vars, 'sop')).toEqual({ kind: 'const', value: 1 });
  });

  it('computes cost', () => {
    expect(cost(p("a'b + ab'"))).toEqual({ terms: 2, literals: 4 });
    expect(cost(p("(a+b)(a'+c)"))).toEqual({ terms: 2, literals: 4 });
    expect(cost(p('a'))).toEqual({ terms: 1, literals: 1 });
    expect(cost(p('a ^ b'))).toEqual({ terms: 1, literals: 2 });
  });
});

describe('NAND/NOR only', () => {
  it('checkOnly accepts and rejects (UAC-ENG-9)', () => {
    expect(checkOnly(p('NAND(a,b)'), 'nand').ok).toBe(true);
    expect(checkOnly(p('NAND(NAND(a,a),b)'), 'nand').ok).toBe(true);
    expect(checkOnly(p("(ab)'"), 'nand').ok).toBe(true);
    expect(checkOnly(p('NAND(a)'), 'nand').ok).toBe(true);
    expect(checkOnly(p("(a+b)'"), 'nor').ok).toBe(true);
    const bad = checkOnly(p("NAND(a', b)"), 'nand');
    expect(bad.ok).toBe(false);
    expect(bad.offending.length).toBe(1);
    expect(checkOnly(p('NAND(a + b, c)'), 'nand').offending).toEqual(['OR']);
    expect(checkOnly(p('NOR(a,b)'), 'nand').offending).toEqual(['NOR']);
    expect(checkOnly(p('a'), 'nor').ok).toBe(true);
  });

  it('toNand / toNor produce equivalent restricted circuits', () => {
    const r = rng(11);
    const vars = ['a', 'b', 'c'];
    for (let i = 0; i < 300; i++) {
      const e = randomExpr(r, vars, 4);
      const n = toNand(e);
      const o = toNor(e);
      expect(checkOnly(n, 'nand'), formatBool(e)).toEqual({ ok: true, offending: [] });
      expect(checkOnly(o, 'nor'), formatBool(e)).toEqual({ ok: true, offending: [] });
      expect(equivalent(e, n, { vars }).equivalent, formatBool(e)).toBe(true);
      expect(equivalent(e, o, { vars }).equivalent, formatBool(e)).toBe(true);
    }
  });

  it('formatBool round-trips toNand/toNor through parseBool', () => {
    const r = rng(23);
    const vars = ['a', 'b', 'c'];
    for (let i = 0; i < 300; i++) {
      const e = randomExpr(r, vars, 4);
      for (const [op, conv] of [
        ['nand', toNand],
        ['nor', toNor],
      ] as const) {
        const c = conv(e);
        const back = p(formatBool(c));
        expect(checkOnly(back, op).ok, formatBool(c)).toBe(checkOnly(c, op).ok);
        expect(checkOnly(back, op).ok).toBe(true);
        expect(equivalent(e, back, { vars }).equivalent, formatBool(c)).toBe(true);
      }
    }
    expect(formatBool(toNor(p("a'b + ab' + c")))).not.toMatch(/''/);
  });

  it('cost of non-two-level expressions counts outer arguments', () => {
    expect(cost(p("AB'C + (A+B)'D"))).toEqual({ terms: 2, literals: 6 });
    expect(cost(p('(a^b)(c+d)e'))).toEqual({ terms: 3, literals: 5 });
  });

  it('SOP becomes two-level NAND-NAND', () => {
    const n = toNand(p("a'b + ab'"));
    expect(n.kind).toBe('nand');
    expect(formatBool(n)).toBe("((NAND(a)b)'(a*NAND(b))')'");
  });
});

describe('security and limits', () => {
  it('rejects overly long, deeply nested, or excessive negation expressions without stack overflow', () => {
    expect(parseBool('('.repeat(200) + 'a' + ')'.repeat(200)).ok).toBe(false);
    expect(parseBool('!'.repeat(200) + 'a').ok).toBe(false);
    expect(parseBool('a' + "'".repeat(20)).ok).toBe(false);
    expect(parseBool('a+'.repeat(35000) + 'b').ok).toBe(false);
  });

  it('caps variable count to avoid 2^n / 1<<31 wrap-around', () => {
    const vars = Array.from({ length: 31 }, (_, i) => `x${i}`);
    expect(() => equivalent(p('a'), p('b'), { vars })).toThrow(RangeError);
    expect(() => truthTable(p('a'), vars)).toThrow(RangeError);
  });

  it('rejects pathological parseIndexList inputs quickly', () => {
    const t0 = performance.now();
    expect(parseIndexList('1' + ' '.repeat(400) + 'x').ok).toBe(false);
    expect(parseIndexList('Σ' + ' '.repeat(400) + 'x').ok).toBe(false);
    expect(performance.now() - t0).toBeLessThan(50);
  });
});
