// Shared checks for the exam guides (content/theory/guida.*.md) and their tests.

import { equivalent, parseBool } from '../../src/engine/bool';
import type { BoolExpr } from '../../src/engine/types';
import { RUBRICS, type RubricId } from '../rubric';

/** Weight of a rubric part as printed in the guides: "1,5" (points) or "35%". */
export function weightLabel(rubricId: RubricId, weight: number): string {
  const r = RUBRICS[rubricId];
  return r.unit === 'points' ? String(weight).replace('.', ',') : `${weight}%`;
}

/** Rows that the "Struttura e punteggio" table of a guide must contain. */
export function structureRows(rubricId: RubricId): string[] {
  return RUBRICS[rubricId].parts.map((p) => `| ${p.label} | ${weightLabel(rubricId, p.weight)} |`);
}

/** Solutions of the «Prova tu» blocks, in order. */
export function trySolutions(md: string): string[] {
  return [...md.matchAll(/^(`{3,})prova\n([\s\S]*?)\n\1$/gm)].map((m) => {
    const [, sol = ''] = m[2]!.split(/^---[ \t]*$/m);
    return sol;
  });
}

/** Parses a Boolean expression of the guides (throws on syntax errors). */
export function P(s: string): BoolExpr {
  const r = parseBool(s);
  if (!r.ok) throw new Error(`parse: ${s}`);
  return r.value;
}

/** True if two expressions are equivalent (over the union of their variables). */
export const eq = (a: string, b: string) => equivalent(P(a), P(b)).equivalent;

/** Number of distinct gates `g(...)` in a nested NAND/NOR expression. */
export function gateCount(s: string, g: 'NAND' | 'NOR'): number {
  const seen = new Set<string>();
  for (let i = s.indexOf(`${g}(`); i >= 0; i = s.indexOf(`${g}(`, i + 1)) {
    let d = 0;
    let j = i + g.length;
    do {
      if (s[j] === '(') d++;
      if (s[j] === ')') d--;
      j++;
    } while (d > 0);
    seen.add(s.slice(i, j));
  }
  return seen.size;
}

/** Every `b:` expression of a guide must be readable by the parser. */
export function boolSnippets(md: string): string[] {
  return [...md.matchAll(/`b:([^`]+)`/g)].map((m) => m[1]!);
}
