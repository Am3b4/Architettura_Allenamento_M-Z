import { describe, expect, it } from 'vitest';
import { fromPatterns, parseBool, toNand, toNor } from './bool';
import {
  detectCanonical,
  detectMinimalPos,
  detectMinimalSop,
  detectOnly,
  detectStepChain,
  gateCount,
  referenceOnly,
} from './detect-bool';
import { minimizePos, minimizeSop } from './minimize';
import type { BoolExpr, BoolFunction } from './types';

const P = (s: string): BoolExpr => {
  const r = parseBool(s);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const ids = (d: { errors: { itemId: string }[] }) => d.errors.map((e) => e.itemId).sort();

// f = Σm(0,2,5,7,8,10,13,15) on a,b,c,d → minimal SOP b'd' + bd, minimal POS (b + d')(b' + d)
const f: BoolFunction = { vars: ['a', 'b', 'c', 'd'], on: [0, 2, 5, 7, 8, 10, 13, 15], dc: [] };

describe('minimal SOP (UAC-COR-3, UAC-COR-4)', () => {
  it('accepts any equivalent minimal SOP, in any order', () => {
    expect(detectMinimalSop(P("bd + b'd'"), f, 'e2.sop').correct).toBe(true);
    expect(detectMinimalSop(P('!b*!d + b*d'), f, 'e2.sop').correct).toBe(true);
  });
  it('equivalent but not minimal: redundant term', () => {
    const d = detectMinimalSop(P("b'd' + bd + a'b'c'd'"), f, 'e2.sop');
    expect(d.errors).toEqual([{ itemId: 'e2.sop.nonprime', count: 1 }]);
    expect(d.notes[0]).toMatch(/^Equivalente ma non minima/);
    expect(d.notes[1]).toMatch(/SOP minima/);
  });
  it('not equivalent: lists differing minterms', () => {
    const d = detectMinimalSop(P("b'd' + bc"), f, 'e2.sop');
    expect(ids(d)).toEqual(['e2.sop.notequiv']);
    expect(d.notes[0]).toMatch(/mintermini 5, 6, 13, 14\./);
  });
  it('E4 prefix', () => {
    expect(ids(detectMinimalSop(P("b'd' + abd + a'bd"), f, 'e4.min'))).toEqual(['e4.min.notmin']);
  });
});

describe('minimal POS', () => {
  it('accepts the minimal POS', () => {
    expect(detectMinimalPos(P("(b + d')(b' + d)"), f).correct).toBe(true);
  });
  it('recognises uncomplemented literals when reading zeros', () => {
    // g = Σm(1,3,5): minimal POS c(a' + b'); zeros read without complementing → c'(a + b)
    const g: BoolFunction = { vars: ['a', 'b', 'c'], on: [1, 3, 5], dc: [] };
    expect(detectMinimalPos(P("c(a' + b')"), g).correct).toBe(true);
    expect(ids(detectMinimalPos(P("c'(a + b)"), g))).toEqual(['e2.pos.literals']);
  });
});

describe('canonical forms (UAC-ENG-10)', () => {
  const g: BoolFunction = { vars: ['a', 'b', 'c'], on: [1, 3, 5], dc: [] };
  it('accepts Σm and ΠM', () => {
    expect(detectCanonical(g, 'sop', { kind: 'sop', indices: [5, 1, 3] }).correct).toBe(true);
    expect(detectCanonical(g, 'pos', { kind: 'unknown', indices: [0, 2, 4, 6, 7] }).correct).toBe(
      true,
    );
  });
  it('confusion SOP/POS and missing terms', () => {
    expect(ids(detectCanonical(g, 'pos', { kind: 'pos', indices: [1, 3, 5] }))).toEqual([
      'e6.can.confused',
    ]);
    expect(detectCanonical(g, 'sop', { kind: 'sop', indices: [1, 3, 6] }).errors).toEqual([
      { itemId: 'e6.can.term', count: 2 },
    ]);
  });
});

describe('all-NAND / all-NOR (UAC-ENG-9)', () => {
  const xor: BoolFunction = { vars: ['a', 'b'], on: [1, 2], dc: [] };
  it('accepts NAND forms, including (xy)′ and NAND(x,x)', () => {
    expect(detectOnly(P('NAND(NAND(NAND(a,a),b), NAND(a,NAND(b,b)))'), xor, 'nand').correct).toBe(
      true,
    );
    expect(detectOnly(P("(((aa)'b)'(a(bb)')')'"), xor, 'nand').correct).toBe(true);
  });
  it('flags simple NOT, other gates, non-equivalence', () => {
    expect(ids(detectOnly(P("NAND(NAND(a',b), NAND(a,b'))"), xor, 'nand'))).toEqual([
      'e6.nand.not',
    ]);
    expect(ids(detectOnly(P("a'b + ab'"), xor, 'nand'))).toEqual(['e6.nand.gates', 'e6.nand.not']);
    expect(ids(detectOnly(P('NAND(a,b)'), xor, 'nand'))).toEqual(['e6.nand.notequiv']);
  });
  it('flags non-minimal NAND forms', () => {
    const ans = P(
      'NAND(NAND(NAND(NAND(a,a),b), NAND(a,NAND(b,b))), NAND(NAND(NAND(a,a),b), NAND(a,NAND(b,b))))',
    );
    // double negation of the XOR: equivalent? NAND(X,X) = X' → not equivalent; build an equivalent bigger one
    expect(detectOnly(ans, xor, 'nand').correct).toBe(false);
    const bigger = P('NAND(NAND(NAND(a,a),b), NAND(a,NAND(b,b)), NAND(NAND(a,a),NAND(b,b),b))');
    expect(ids(detectOnly(bigger, xor, 'nand'))).toEqual(['e6.nand.notmin']);
  });
  it('reference forms are valid and gate counts are consistent', () => {
    for (const op of ['nand', 'nor'] as const) {
      const r = referenceOnly(f, op);
      expect(detectOnly(r, f, op).correct).toBe(true);
      expect(gateCount(r, op)).toBeGreaterThan(0);
    }
  });
  it('accepts all minimal SOP/POS solutions converted to NAND/NOR', () => {
    const g: BoolFunction = { vars: ['a', 'b', 'c'], on: [0, 1, 2, 5, 6, 7], dc: [] };
    const sops = minimizeSop(g).solutions;
    expect(sops.length).toBeGreaterThan(1);
    for (const sol of sops) {
      expect(detectOnly(toNand(fromPatterns(sol, g.vars, 'sop')), g, 'nand').correct).toBe(true);
    }
    const gPos: BoolFunction = { vars: ['a', 'b', 'c'], on: [3, 4], dc: [] };
    const poss = minimizePos(gPos).solutions;
    expect(poss.length).toBeGreaterThan(1);
    for (const sol of poss) {
      expect(detectOnly(toNor(fromPatterns(sol, gPos.vars, 'pos')), gPos, 'nor').correct).toBe(
        true,
      );
    }
  });
});

describe('detectStepChain (passaggi E6)', () => {
  it('accetta una catena di semplificazione valida passo per passo', () => {
    const res = detectStepChain(
      P("(a + b)' + ab'"),
      [
        { expr: P("a'b' + ab'"), rule: 'De Morgan' },
        { expr: P("(a' + a)b'"), rule: 'distributiva' },
      ],
      P("b'"),
      ['a', 'b'],
    );
    expect(res.allOk).toBe(true);
    expect(res.firstBadStep).toBeNull();
  });

  it('segnala il primo passaggio intermedio non equivalente (es. De Morgan errato)', () => {
    const res = detectStepChain(
      P("(a + b)' + ab'"),
      [
        { expr: P("a' + b' + ab'"), rule: 'De Morgan' },
        { expr: P("b'"), rule: 'assorbimento' },
      ],
      P("b'"),
      ['a', 'b'],
    );
    expect(res.allOk).toBe(false);
    expect(res.firstBadStep).toBe(1);
    expect(res.notes[0]).toMatch(/^Passaggio 1 \(De Morgan\): non equivalente/);
  });
});
