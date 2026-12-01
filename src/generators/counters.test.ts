import { describe, expect, it } from 'vitest';
import { RUBRICS } from '../../content/rubric';
import { canonical, formatBool } from '../engine/bool';
import { correctExercise } from '../engine/correct';
import type { Answers, Difficulty, Exercise } from '../engine/exercise';
import { asyncResetLogic } from '../engine/registers';
import { COUNTER_GENERATORS } from './counters';
import { validateExercise } from './validate';

const [sync, async_] = COUNTER_GENERATORS as [
  (typeof COUNTER_GENERATORS)[0],
  (typeof COUNTER_GENERATORS)[0],
];
const DIFFS: Difficulty[] = [1, 2, 3];
const all = (ex: Exercise): Answers => Object.assign({}, ...ex.parts.map((p) => p.expected ?? {}));
const errs = (ex: Exercise, a: Answers, part: number) =>
  correctExercise(RUBRICS.CNT, ex, a).corrections[ex.parts[part]!.id]!.errors.map(
    (e) => `${e.itemId}×${e.count ?? 1}`,
  );
const toAnswer = (v: string) => v.split(',').join(', ');

describe('generatori CNT', () => {
  it.each(DIFFS)('difficoltà %i: 30 seed validi e deterministici', (d) => {
    for (const g of COUNTER_GENERATORS)
      for (let seed = 1; seed <= 30; seed++) {
        const ex = g.generate(seed, d);
        expect(validateExercise(ex, RUBRICS.CNT)).toEqual([]);
        expect(g.generate(seed, d)).toEqual(ex);
        expect(ex.examType).toBeNull();
        expect(ex.id).toBe(`gen:${g.id}:${d}:${seed}`);
        const total = correctExercise(RUBRICS.CNT, ex, all(ex)).total;
        expect(total.score).toBe(ex.points);
      }
  });

  it.each(DIFFS)('difficoltà %i: ogni errore tipico di sequenza è riconosciuto', (d) => {
    let seen = 0;
    for (const g of COUNTER_GENERATORS)
      for (let seed = 1; seed <= 30; seed++) {
        const ex = g.generate(seed, d);
        const item = ex.parts[0]!.check;
        if (item?.kind !== 'values') throw new Error('values atteso');
        for (const t of item.items[0]!.typical ?? []) {
          expect(errs(ex, { ...all(ex), S: toAnswer(t.value) }, 0)).toEqual([`${t.itemId}×1`]);
          seen++;
        }
      }
    expect(seen).toBeGreaterThan(0);
  });

  it('i tre errori tipici compaiono nel contatore asincrono e in quello sincrono', () => {
    const ids = (g: typeof sync, d: Difficulty) => {
      const found = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const c = g.generate(seed, d).parts[0]!.check;
        if (c?.kind === 'values') for (const t of c.items[0]!.typical ?? []) found.add(t.itemId);
      }
      return [...found].sort();
    };
    expect(ids(async_, 2)).toEqual(['cnt.async.reset', 'cnt.dir', 'cnt.nowrap']);
    expect(ids(sync, 2)).toEqual(['cnt.dir', 'cnt.nowrap']);
  });

  it('stato errato: un simbolo sbagliato = una occorrenza di cnt.state', () => {
    for (const g of COUNTER_GENERATORS) {
      const ex = g.generate(5, 2);
      const syms = all(ex).S!.split(', ');
      const bad = [...syms];
      const last = bad.length - 1;
      bad[last] = bad[last]!.replace(/./, (c) => (c === '0' ? '1' : '0'));
      const typical =
        ex.parts[0]!.check?.kind === 'values'
          ? ex.parts[0]!.check.items[0]!.typical!.map((t) => toAnswer(t.value))
          : [];
      if (!typical.includes(bad.join(', ')))
        expect(errs(ex, { ...all(ex), S: bad.join(', ') }, 0)).toEqual(['cnt.state×1']);
    }
  });

  it('sequenza: errore propagato penalizzato una sola volta (nextMap)', () => {
    const ex = sync.generate(5, 2);
    const check = ex.parts[0]!.check;
    if (check?.kind !== 'values') throw new Error('values expected');
    const nextMap = check.items[0]!.nextMap!;
    expect(nextMap).toBeDefined();
    const syms = all(ex).S!.split(', ');
    const wrongS1 = Object.keys(nextMap).find((k) => k !== syms[1])!;
    const prop = [...syms];
    prop[1] = wrongS1;
    for (let i = 2; i < prop.length; i++) prop[i] = nextMap[prop[i - 1]!]!;
    const res = correctExercise(RUBRICS.CNT, ex, { ...all(ex), S: prop.join(', ') });
    expect(res.corrections['a']!.errors).toEqual([{ itemId: 'cnt.state' }]);
    expect(res.corrections['a']!.notes[0]).toMatch(/errore propagato/);
  });

  it('sequenza attesa coerente con il modulo e il verso (sync mod-k)', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const ex = sync.generate(seed, 1); // up, mod k
      const k = Number(/MOD-(\d+)/.exec(ex.title)![1]);
      const vals = all(ex)
        .S!.split(', ')
        .map((s) => parseInt(s, 2));
      vals.forEach((v, i) => {
        if (i > 0) expect(v).toBe((vals[i - 1]! + 1) % k);
      });
    }
  });

  it('tabella: riga errata e indifferenze non trattate', () => {
    let rowChecked = false;
    let dcChecked = false;
    for (let seed = 1; seed <= 30; seed++) {
      const ex = sync.generate(seed, 2);
      const a = all(ex);
      const key = Object.keys(a).find((x) => x.startsWith('T.'))!;
      const col = a[key]!;
      const flipAt = [...col].findIndex((c) => c !== '-');
      const flipped = col[flipAt] === '0' ? '1' : '0';
      expect(
        errs(ex, { ...a, [key]: col.slice(0, flipAt) + flipped + col.slice(flipAt + 1) }, 1),
      ).toEqual(['cnt.tab.row×1']);
      rowChecked = true;
      const dc = col.indexOf('-');
      if (dc >= 0) {
        expect(errs(ex, { ...a, [key]: col.slice(0, dc) + '0' + col.slice(dc + 1) }, 1)).toEqual([
          'cnt.tab.dc×1',
        ]);
        dcChecked = true;
      }
    }
    expect(rowChecked && dcChecked).toBe(true);
  });

  it('equazioni: non equivalente e non minima', () => {
    let notmin = 0;
    for (let seed = 1; seed <= 20; seed++) {
      for (const d of DIFFS) {
        const ex = sync.generate(seed, d);
        const a = all(ex);
        const part = ex.parts[2]!;
        if (part.check?.kind !== 'minimalSop') throw new Error('minimalSop atteso');
        const { field, f } = part.check.items[0]!;
        const wrong = a[field] === '0' ? '1' : '0';
        const wrongIsEquiv = wrong === '0' ? f.on.length === 0 : f.on.length === 1 << f.vars.length;
        if (!wrongIsEquiv)
          expect(errs(ex, { ...a, [field]: wrong }, 2)).toEqual(['cnt.eq.notequiv×1']);
        const canon = formatBool(canonical(f).sop);
        if (canon.split('+').length > a[field]!.split('+').length) {
          const got = errs(ex, { ...a, [field]: canon }, 2);
          expect(got).toHaveLength(1);
          expect(got[0]).toMatch(/^cnt\.eq\.notmin×/);
          notmin++;
        }
      }
    }
    expect(notmin).toBeGreaterThan(0);
  });

  it('asincrono: la logica di reset in su è l’AND dei bit a 1 del modulo', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const ex = async_.generate(seed, 1); // up
      const k = Number(/MOD-(\d+)/.exec(ex.title)![1]);
      const n =
        ex.parts[0]!.fields[0]!.kind === 'sequence'
          ? (ex.parts[0]!.fields[0] as { width: number }).width
          : 0;
      const logic = asyncResetLogic({ width: n, direction: 'up', modulus: k })!;
      const want = logic.andBits.map((i) => `y${i}`).sort();
      const got = (all(ex).R!.match(/y\d/g) ?? []).sort();
      expect(got).toEqual(want);
    }
  });

  it('asincrono: l’AND dei bit dello stato di reset prende pieni punti', () => {
    for (const d of DIFFS)
      for (let seed = 1; seed <= 30; seed++) {
        const ex = async_.generate(seed, d);
        const check = ex.parts[1]!.check!;
        if (check.kind !== 'equivalentEach') throw new Error('equivalentEach atteso');
        const { f } = check.items[0]!;
        const m = f.on[0]!;
        const and = f.vars
          .map((v, i) => ((m >> (f.vars.length - 1 - i)) & 1 ? v : `${v}'`))
          .join(' ');
        expect(f.on).toHaveLength(1);
        expect(errs(ex, { ...all(ex), R: and }, 1)).toEqual([]);
        const c = correctExercise(RUBRICS.CNT, ex, { ...all(ex), R: and });
        expect(c.corrections[ex.parts[1]!.id]!.correct).toBe(true);
      }
  });

  it('asincrono: la sequenza non contiene mai lo stato transitorio', () => {
    for (const d of DIFFS)
      for (let seed = 1; seed <= 30; seed++) {
        const ex = async_.generate(seed, d);
        const k = Number(/MOD-(\d+)/.exec(ex.title)![1]);
        for (const s of all(ex).S!.split(', ')) expect(parseInt(s, 2)).toBeLessThan(k);
      }
  });
});
