import { describe, expect, it } from 'vitest';
import { equivalent, parseBool } from '../../src/engine/bool';
import { minimizeSop } from '../../src/engine/minimize';
import { functionFromExpr } from '../../src/engine/bool';
import md from './bool.alg.md?raw';

const P = (s: string) => {
  const r = parseBool(s);
  if (!r.ok) throw new Error(`parse: ${s}`);
  return r.value;
};
const eq = (a: string, b: string) => equivalent(P(a), P(b)).equivalent;

describe('bool.alg (valori verificati col motore)', () => {
  it('ogni espressione b: del testo si legge col parser', () => {
    const all = [...md.matchAll(/`b:([^`]+)`/g)].map((m) => m[1]!);
    expect(all.length).toBeGreaterThan(30);
    for (const s of all) expect(parseBool(s).ok, s).toBe(true);
  });

  it('ogni identità `b:L` = `b:R` della scheda è una tautologia (tranne le due citate come false)', () => {
    const pairs = [...md.matchAll(/`b:([^`]+)` = `b:([^`]+)`/g)].map((m) => [m[1]!, m[2]!]);
    expect(pairs.length).toBeGreaterThanOrEqual(24);
    for (const [l, r] of pairs) expect(eq(l!, r!), `${l} = ${r}`).toBe(true);
  });

  it("De Morgan citato come errato non è un'identità", () => {
    expect(eq("(a + b)'", "a' + b'")).toBe(false);
    expect(eq("(a + b)'", "a'b'")).toBe(true);
  });

  it('esempio di semplificazione: ogni passo è equivalente e il risultato è minimo', () => {
    const steps = [
      "(a + b)(a' + b)(b + c) + a'c",
      "(b + aa')(b + c) + a'c",
      "(b + 0)(b + c) + a'c",
      "b(b + c) + a'c",
      "b + a'c",
    ];
    for (const s of steps) {
      expect(md).toContain(`\`b:${s}\``);
      expect(eq(steps[0]!, s), s).toBe(true);
    }
    const min = minimizeSop(functionFromExpr(P(steps[0]!)));
    expect(min.cost).toEqual({ terms: 2, literals: 3 });
  });

  it('esempio De Morgan', () => {
    const steps = ["((a + b')c')'", "(a + b')' + c", "a'b + c"];
    for (const s of steps) {
      expect(md).toContain(`\`b:${s}\``);
      expect(eq(steps[0]!, s), s).toBe(true);
    }
  });

  it('esempio consenso: il termine bc è ridondante', () => {
    expect(eq("ab + a'c + bc", "ab + a'c")).toBe(true);
    expect(md).toContain("`b:ab + a'c + bc`");
    expect(minimizeSop(functionFromExpr(P("ab + a'c + bc"))).cost).toEqual({
      terms: 2,
      literals: 4,
    });
  });
});
