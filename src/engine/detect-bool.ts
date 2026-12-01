// Typical-error detectors for Boolean answers (E2 SOP/POS, E4 minimal form,
// E6 canonical forms and all-NAND / all-NOR). Item ids refer to content/rubric.ts.

import {
  checkOnly,
  equivalent,
  fromPatterns,
  functionFromExpr,
  matchesFunction,
  toNand,
  toNor,
} from './bool';
import type { Detection, FoundError } from './grading';
import { checkMinimal, minimizePos, minimizeSop } from './minimize';
import type { BoolExpr, BoolFunction } from './types';

const listOf = (xs: number[]) => xs.join(', ');

function differenceNote(diff: number[]): string {
  const shown = diff.slice(0, 8);
  const more = diff.length > shown.length ? ` e altri ${diff.length - shown.length}` : '';
  return `Non equivalente: differisce sui mintermini ${listOf(shown)}${more}.`;
}

function minimalSolutionNote(f: BoolFunction, form: 'sop' | 'pos'): string {
  const sol = (form === 'sop' ? minimizeSop(f) : minimizePos(f)).solutions[0] ?? [];
  const label = form === 'sop' ? 'SOP' : 'POS';
  return `Una ${label} minima: ${formatPatterns(sol, f.vars, form)}.`;
}

function formatPatterns(ps: string[], vars: string[], form: 'sop' | 'pos'): string {
  const term = (p: string) => {
    const lits: string[] = [];
    for (let i = 0; i < p.length; i++) {
      const v = vars[i]!;
      if (p[i] === '-') continue;
      // SOP: '1' = plain literal. POS (cube of zeros): '1' = complemented literal.
      const plain = (p[i] === '1') === (form === 'sop');
      lits.push(plain ? v : `${v}'`);
    }
    if (form === 'sop') return lits.length ? lits.join('') : '1';
    return lits.length > 1 ? `(${lits.join(' + ')})` : (lits[0] ?? '0');
  };
  if (ps.length === 0) return form === 'sop' ? '0' : '1';
  return form === 'sop' ? ps.map(term).join(' + ') : ps.map(term).join('');
}

/**
 * Minimal SOP (E2 part "sop" with prefix 'e2.sop', or E4 part "minima" with 'e4.min').
 * UAC-COR-4: "equivalente ma non minima" → penalty + a minimal solution in the notes.
 */
export function detectMinimalSop(
  answer: BoolExpr,
  f: BoolFunction,
  prefix: 'e2.sop' | 'e4.min',
): Detection {
  const c = checkMinimal(answer, f, 'sop');
  if (c.minimal) return { correct: true, wrong: false, errors: [], notes: [] };
  const notes: string[] = [];
  const errors: FoundError[] = [];
  if (!c.equivalent) {
    notes.push(differenceNote(c.differences), minimalSolutionNote(f, 'sop'));
    errors.push({ itemId: `${prefix}.notequiv` });
    return { correct: false, wrong: false, errors, notes };
  }
  const extra = c.cost.literals - c.minCost.literals;
  notes.push(
    c.isForm
      ? `Equivalente ma non minima: ${c.cost.terms} termini e ${c.cost.literals} letterali (minimo ${c.minCost.terms} e ${c.minCost.literals}${extra > 0 ? `, ${extra} letterali in più` : ''}).`
      : 'Equivalente, ma non è in forma SOP (somma di prodotti di letterali).',
    minimalSolutionNote(f, 'sop'),
  );
  if (prefix === 'e4.min') {
    errors.push({ itemId: 'e4.min.notmin' });
  } else {
    const bad = new Set([...c.nonPrime, ...c.redundant]);
    if (bad.size > 0) errors.push({ itemId: 'e2.sop.nonprime', count: bad.size });
    else errors.push({ itemId: 'e2.sop.cover' });
  }
  return { correct: false, wrong: false, errors, notes };
}

/** Swaps every literal x ↔ x' (used to recognise zeros read with uncomplemented literals). */
function complementLiterals(e: BoolExpr): BoolExpr {
  switch (e.kind) {
    case 'const':
      return e;
    case 'var':
      return { kind: 'not', arg: e };
    case 'not':
      return e.arg.kind === 'var' ? e.arg : { kind: 'not', arg: complementLiterals(e.arg) };
    default:
      return { kind: e.kind, args: e.args.map(complementLiterals) };
  }
}

/** Minimal POS (E2 part "pos"). */
export function detectMinimalPos(answer: BoolExpr, f: BoolFunction): Detection {
  const c = checkMinimal(answer, f, 'pos');
  if (c.minimal) return { correct: true, wrong: false, errors: [], notes: [] };
  if (!c.equivalent) {
    if (matchesFunction(complementLiterals(answer), f).equivalent) {
      return {
        correct: false,
        wrong: false,
        errors: [{ itemId: 'e2.pos.literals' }],
        notes: [
          'Nella lettura degli zeri ogni variabile che vale 1 va complementata (e viceversa).',
          minimalSolutionNote(f, 'pos'),
        ],
      };
    }
    return {
      correct: false,
      wrong: false,
      errors: [{ itemId: 'e2.pos.notequiv' }],
      notes: [differenceNote(c.differences), minimalSolutionNote(f, 'pos')],
    };
  }
  const bad = new Set([...c.nonPrime, ...c.redundant]);
  return {
    correct: false,
    wrong: false,
    errors: [{ itemId: 'e2.pos.notmin', count: Math.max(1, bad.size) }],
    notes: [
      c.isForm
        ? `Equivalente ma non minima: ${c.cost.terms} clausole e ${c.cost.literals} letterali (minimo ${c.minCost.terms} e ${c.minCost.literals}).`
        : 'Equivalente, ma non è in forma POS (prodotto di somme di letterali).',
      minimalSolutionNote(f, 'pos'),
    ],
  };
}

/**
 * Canonical form as an index list (E6 part "canonica"). `asked` = the requested form;
 * `answer.kind` = how the student labelled it ('unknown' if just a list).
 */
export function detectCanonical(
  f: BoolFunction,
  asked: 'sop' | 'pos',
  answer: { kind: 'sop' | 'pos' | 'unknown'; indices: number[] },
): Detection {
  const size = 1 << f.vars.length;
  const on = new Set(f.on);
  const dc = new Set(f.dc);
  const minterms = f.on.slice().sort((a, b) => a - b);
  const maxterms: number[] = [];
  for (let i = 0; i < size; i++) if (!on.has(i) && !dc.has(i)) maxterms.push(i);
  const expected = asked === 'sop' ? minterms : maxterms;
  const other = asked === 'sop' ? maxterms : minterms;
  const given = new Set(answer.indices.filter((i) => !dc.has(i)));
  const same = (xs: number[]) => xs.length === given.size && xs.every((x) => given.has(x));
  const label = asked === 'sop' ? 'Σm' : 'ΠM';
  const expectedText = `${label}(${listOf(expected)})`;
  if (same(expected) && (answer.kind === 'unknown' || answer.kind === asked)) {
    return { correct: true, wrong: false, errors: [], notes: [] };
  }
  if (
    (same(other) && expected.length !== other.length) ||
    (same(expected) && answer.kind !== asked)
  ) {
    return {
      correct: false,
      wrong: false,
      errors: [{ itemId: 'e6.can.confused' }],
      notes: [`Confusione SOP/POS: la forma richiesta è ${expectedText}.`],
    };
  }
  const exp = new Set(expected);
  const missing = expected.filter((i) => !given.has(i));
  const extra = [...given].filter((i) => !exp.has(i));
  const count = missing.length + extra.length;
  const notes: string[] = [];
  if (missing.length) notes.push(`Mancano: ${listOf(missing)}.`);
  if (extra.length) notes.push(`In più: ${listOf(extra)}.`);
  notes.push(`Forma corretta: ${expectedText}.`);
  return { correct: false, wrong: false, errors: [{ itemId: 'e6.can.term', count }], notes };
}

/** Number of NAND (resp. NOR) gates, counting `(xy)'` as one gate. */
export function gateCount(e: BoolExpr, op: 'nand' | 'nor'): number {
  const inner = op === 'nand' ? 'and' : 'or';
  switch (e.kind) {
    case 'const':
    case 'var':
      return 0;
    case 'not':
      if (e.arg.kind === inner) return 1 + e.arg.args.reduce((s, a) => s + gateCount(a, op), 0);
      return 1 + gateCount(e.arg, op);
    default:
      return 1 + e.args.reduce((s, a) => s + gateCount(a, op), 0);
  }
}

/** Reference all-NAND (from a minimal SOP) or all-NOR (from a minimal POS) for `f`. */
export function referenceOnly(f: BoolFunction, op: 'nand' | 'nor'): BoolExpr {
  if (op === 'nand') return toNand(fromPatterns(minimizeSop(f).solutions[0] ?? [], f.vars, 'sop'));
  return toNor(fromPatterns(minimizePos(f).solutions[0] ?? [], f.vars, 'pos'));
}

/** All-NAND / all-NOR expression (E6 parts "nand" / "nor"; UAC-ENG-9). */
export function detectOnly(answer: BoolExpr, f: BoolFunction, op: 'nand' | 'nor'): Detection {
  const errors: FoundError[] = [];
  const notes: string[] = [];
  const NAME = op.toUpperCase();
  const m = matchesFunction(answer, f);
  if (!m.equivalent) {
    errors.push({ itemId: `e6.${op}.notequiv` });
    notes.push(differenceNote(m.differences));
  }
  const only = checkOnly(answer, op);
  if (!only.ok) {
    const simpleNot = only.offending.filter((o) => o.startsWith('NOT'));
    const others = only.offending.filter((o) => !o.startsWith('NOT'));
    if (others.length) {
      errors.push({ itemId: `e6.${op}.gates` });
      notes.push(`Operatori non ammessi: ${others.join(', ')}.`);
    }
    if (simpleNot.length) {
      errors.push({ itemId: `e6.${op}.not` });
      notes.push(`La negazione va realizzata con ${NAME}(x, x).`);
    }
  }
  if (m.equivalent && only.ok) {
    const minSolutions = op === 'nand' ? minimizeSop(f).solutions : minimizePos(f).solutions;
    const refs =
      minSolutions.length > 0
        ? minSolutions.map((sol) =>
            op === 'nand'
              ? toNand(fromPatterns(sol, f.vars, 'sop'))
              : toNor(fromPatterns(sol, f.vars, 'pos')),
          )
        : [referenceOnly(f, op)];
    const maxRefGates = Math.max(...refs.map((r) => gateCount(r, op)));
    const gates = gateCount(answer, op);
    if (gates > maxRefGates) {
      errors.push({ itemId: `e6.${op}.notmin` });
      notes.push(`Usa ${gates} porte ${NAME}; ne bastano ${maxRefGates}.`);
    }
  }
  return { correct: errors.length === 0, wrong: false, errors, notes };
}

/** Plain equivalence check between two expressions, as a Detection (no rubric item). */
export function detectEquivalent(answer: BoolExpr, reference: BoolExpr): Detection {
  const r = equivalent(answer, reference);
  return r.equivalent
    ? { correct: true, wrong: false, errors: [], notes: [] }
    : { correct: false, wrong: true, errors: [], notes: [differenceNote(r.differences)] };
}

/** Checks an algebraic simplification chain start -> step[0] -> ... -> finalExpr step by step. */
export function detectStepChain(
  start: BoolExpr,
  steps: { expr: BoolExpr; rule: string }[],
  finalExpr: BoolExpr,
  vars: string[],
): { allOk: boolean; firstBadStep: number | null; notes: string[] } {
  const notes: string[] = [];
  let prev = start;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    const prevFn = functionFromExpr(prev, vars);
    const m = matchesFunction(s.expr, prevFn);
    if (!m.equivalent) {
      const ruleTag = s.rule ? ` (${s.rule})` : '';
      notes.push(
        `Passaggio ${i + 1}${ruleTag}: non equivalente al passaggio precedente (differisce sui mintermini ${listOf(m.differences.slice(0, 6))}${m.differences.length > 6 ? '…' : ''}).`,
      );
      return { allOk: false, firstBadStep: i + 1, notes };
    }
    prev = s.expr;
  }
  const finalCheck = matchesFunction(finalExpr, functionFromExpr(prev, vars));
  if (!finalCheck.equivalent) {
    notes.push(
      `Il risultato finale non equivale all’ultimo passaggio intermedio (differisce sui mintermini ${listOf(finalCheck.differences.slice(0, 6))}${finalCheck.differences.length > 6 ? '…' : ''}).`,
    );
    return { allOk: false, firstBadStep: steps.length + 1, notes };
  }
  notes.push(
    `Tutti i ${steps.length} ${steps.length === 1 ? 'passaggio intermedio è equivalente' : 'passaggi intermedi sono equivalenti'}.`,
  );
  return { allOk: true, firstBadStep: null, notes };
}
