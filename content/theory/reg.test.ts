import { describe, expect, it } from 'vitest';
import { equivalent, functionFromExpr, parseBool } from '../../src/engine/bool';
import {
  asyncClockSources,
  asyncResetLogic,
  counterSelfCorrection,
  counterSynthesis,
  interconnectControl,
  selectWidth,
  simulateAsyncCounter,
  simulateRegister,
  simulateTransfers,
  universalStep,
  type RegisterOp,
  type UniversalCode,
} from '../../src/engine/registers';
import md from './reg.md?raw';

const P = (s: string) => {
  const r = parseBool(s);
  if (!r.ok) throw new Error(`parse: ${s}`);
  return r.value;
};
const eq = (a: string, b: string, vars: string[]) => equivalent(P(a), P(b), { vars }).equivalent;
const cell = (v: string | number) => String(v);

describe('reg (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser', () => {
    const all = [...md.matchAll(/`b:([^`]+)`/g)].map((m) => m[1]!);
    expect(all.length).toBeGreaterThan(8);
    for (const s of all) expect(parseBool(s).ok, s).toBe(true);
  });

  it('scorrimento: sequenza di 4 clock, uscite, moltiplicazione e divisione', () => {
    const ops: RegisterOp[] = [
      { op: 'shiftLeft', serialIn: 1 },
      { op: 'shiftLeft', serialIn: 0 },
      { op: 'shiftRight', serialIn: 1 },
      { op: 'shiftRight', serialIn: 0 },
    ];
    const sim = simulateRegister('10110', ops);
    expect(sim.states).toEqual(['10110', '01101', '11010', '11101', '01110']);
    const label = ['stato iniziale', 'sinistra, ingresso 1', 'sinistra, ingresso 0'].concat([
      'destra, ingresso 1',
      'destra, ingresso 0',
    ]);
    sim.states.forEach((s, t) => {
      const out = t === 0 ? '' : String(sim.outs[t - 1]);
      expect(md).toContain(`| ${t} | ${label[t]} | \`${s}\` |${out ? ` ${out} ` : ' '}|`);
    });
    expect(md).toContain(`Sequenza dei bit usciti: \`${sim.serialOut}\``);
    expect(sim.serialOut).toBe('1001');

    const mul = simulateRegister('0110', [{ op: 'shiftLeft' }, { op: 'shiftLeft' }]);
    expect(mul.states).toEqual(['0110', '1100', '1000']);
    expect(parseInt(mul.states[1]!, 2)).toBe(2 * 6);
    expect(mul.outs).toEqual([0, 1]); // il secondo scorrimento perde un 1
    expect(md).toContain('da `0110` (6) due scorrimenti a sinistra danno `1100` (12) e poi `1000`');
    expect(md).toContain('24 non sta in 4 bit');

    const div = simulateRegister('01100', [{ op: 'shiftRight' }, { op: 'shiftRight' }]);
    expect(div.states).toEqual(['01100', '00110', '00011']);
    expect(div.states.map((s) => parseInt(s, 2))).toEqual([12, 6, 3]);
    expect(md).toContain(
      'da `01100` (12) due scorrimenti a destra danno `00110` (6) e `00011` (3)',
    );
  });

  it('scorrimento aritmetico e rotazione', () => {
    const ar = simulateRegister('1010', [{ op: 'arithShiftRight' }, { op: 'arithShiftRight' }]);
    expect(ar.states).toEqual(['1010', '1101', '1110']);
    // valori in complemento a 2 su 4 bit
    const ca2 = (s: string) => parseInt(s, 2) - (s[0] === '1' ? 16 : 0);
    expect(ar.states.map(ca2)).toEqual([-6, -3, -2]);
    expect(md).toContain('`1010` (−6) → `1101` (−3) → `1110` (−2');
    const logical = simulateRegister('1010', [{ op: 'shiftRight' }]);
    expect(logical.states[1]).toBe('0101');
    const log2 = simulateRegister('1110', [{ op: 'shiftRight' }]);
    expect(log2.states[1]).toBe('0111');
    expect(md).toContain('si otterrebbe `0111`');

    const rot = simulateRegister('1101', [{ op: 'rotateLeft' }, { op: 'rotateLeft' }]);
    expect(rot.states).toEqual(['1101', '1011', '0111']);
    expect(md).toContain('due rotazioni a sinistra danno `1011` e `0111`');
    const back = simulateRegister('0111', [{ op: 'rotateRight' }]);
    expect(back.states[1]).toBe('1011');
    expect(md).toContain('da `0111` riporta a `1011`');
  });

  it('registro universale: codici e sequenza', () => {
    const steps: [UniversalCode, { parallel?: string; serialIn?: 0 | 1 }][] = [
      ['11', { parallel: '1001' }],
      ['01', { serialIn: 1 }],
      ['10', { serialIn: 0 }],
      ['00', {}],
    ];
    const desc = [
      '`11` (carica `1001`)',
      '`01` (destra, ingresso 1)',
      '`10` (sinistra, ingresso 0)',
      '`00` (mantieni)',
    ];
    let s = '0000';
    expect(md).toContain('| 0 | | `0000` |');
    steps.forEach(([code, inp], i) => {
      s = universalStep(s, code, inp).next;
      expect(md).toContain(`| ${i + 1} | ${desc[i]} | \`${s}\` |`);
    });
    expect(s).toBe('1000');
    // tabella dei codici
    const names: Record<UniversalCode, string> = {
      '00': 'mantieni',
      '01': 'scorri a destra',
      '10': 'scorri a sinistra',
      '11': 'carica il dato parallelo',
    };
    for (const [c, n] of Object.entries(names))
      expect(md).toContain(`| ${c.split('').join('')} | ${n} |`);
    expect(universalStep('0110', '01').next).toBe('0011'); // destra
    expect(universalStep('0110', '10').next).toBe('1100'); // sinistra
    expect(md).toContain('convenzione di questo sito');
  });

  it('contatore mod 6 con FF JK: tabella, equazioni, autocorrezione', () => {
    const c = counterSynthesis({ width: 3, ffType: 'JK', modulus: 6 });
    expect(c.sequence).toEqual([0, 1, 2, 3, 4, 5]);
    const pair = (r: (typeof c.table)[number], i: number) =>
      `${cell(r.pins[`J${i}`]!)} ${cell(r.pins[`K${i}`]!)}`;
    for (const r of c.table) {
      const fut = r.next.includes('-') ? '- - -' : r.next;
      const row = `| ${r.state} | ${fut} | ${pair(r, 2)} | ${pair(r, 1)} | ${pair(r, 0)} |`;
      expect(md, row).toContain(row);
    }
    const expected: Record<string, string> = {
      J2: 'y1y0',
      K2: 'y0',
      J1: "y2'y0",
      K1: 'y0',
      J0: '1',
      K0: '1',
    };
    const vars = c.vars;
    for (const [pin, e] of Object.entries(expected)) {
      expect(eq(c.sop[pin]!.text, e, vars), pin).toBe(true);
      expect(md).toContain(`\`b:${e}\``);
      // l'espressione è equivalente alla funzione minimizzata dal motore (con le indifferenze)
      const f = c.functions[pin]!;
      const g = functionFromExpr(P(e), vars);
      for (const m of f.on) expect(g.on).toContain(m);
      for (const m of g.on) expect(f.on.includes(m) || f.dc.includes(m)).toBe(true);
    }
    expect(md).toContain(
      "J2 = `b:y1y0`, K2 = `b:y0`, J1 = `b:y2'y0`, K1 = `b:y0`, J0 = `b:1`, K0 = `b:1`",
    );
    expect(c.table.filter((r) => r.next.includes('-')).map((r) => r.state)).toEqual(['110', '111']);

    const sc = counterSelfCorrection(c.circuit, c.sequence);
    expect(sc).toEqual([
      { state: 6, path: [6, 7, 0], clocks: 2, enters: 0 },
      { state: 7, path: [7, 0], clocks: 1, enters: 0 },
    ]);
    expect(md).toContain('da `110` il contatore va in `111` e poi in `000` (2 clock');
    expect(md).toContain('da `111` va in `000` (1 clock)');
  });

  it('contatore mod 6 con FF T e contatore up/down', () => {
    const t = counterSynthesis({ width: 3, ffType: 'T', modulus: 6 });
    const want = { T2: 'y1y0 + y2y0', T1: "y2'y0", T0: '1' };
    for (const [pin, e] of Object.entries(want)) {
      expect(eq(t.sop[pin]!.text, e, t.vars), pin).toBe(true);
    }
    expect(md).toContain("T2 = `b:y1y0 + y2y0`, T1 = `b:y2'y0`, T0 = `b:1`");
    const d = counterSynthesis({ width: 2, ffType: 'T', direction: 'bidirectional' });
    expect(d.circuit.inputVars).toEqual(['u']);
    expect(eq(d.sop['T1']!.text, "u'y0' + uy0", d.vars)).toBe(true);
    expect(eq(d.sop['T0']!.text, '1', d.vars)).toBe(true);
    expect(md).toContain("T1 = `b:u'y0' + uy0` e T0 = `b:1`");
  });

  it('contatori asincroni: sorgenti di clock, reset, simulazione', () => {
    expect(asyncClockSources(3, 'up')).toEqual(['clock', 'y0', 'y1']);
    expect(asyncClockSources(3, 'down')).toEqual(['clock', "y0'", "y1'"]);
    expect(md).toContain('FF0 ← clock, FF1 ← `y0`, FF2 ← `y1`');
    expect(md).toContain("FF1 ← `y0'`, FF2 ← `y1'`");

    const up = { width: 3, direction: 'up', modulus: 6 } as const;
    const rl = asyncResetLogic(up)!;
    expect(rl.triggerState).toBe(6);
    expect(rl.text).toBe('y2 AND y1');
    expect(rl.clearBits).toEqual([2, 1, 0]);
    expect(md).toContain('Lo stato 6 è `110`');
    expect(md).toContain('`y2 AND y1`');
    const sim = simulateAsyncCounter(up, 7);
    sim.rows.forEach((r) => {
      const mid = r.ripple.slice(0, -1);
      // la colonna "intermedi" elenca i valori prima di quello finale solo se ve ne sono più di uno
      const shown = r.ripple.length === 1 ? r.ripple : r.ripple;
      const dopo = r.transient
        ? `\`${r.after}\` (transitorio \`${r.transient}\`)`
        : `\`${r.after}\``;
      const row = `| ${r.clock} | \`${r.before}\` | ${shown.map((x) => `\`${x}\``).join(', ')} | ${dopo} |`;
      expect(mid.length).toBe(r.ripple.length - 1);
      expect(md, row).toContain(row);
    });
    expect(sim.states).toEqual(['000', '001', '010', '011', '100', '101', '000', '001']);
    expect(md).toContain(`Sequenza stabile: ${sim.states.map((s) => `\`${s}\``).join(', ')}.`);

    const dn = { width: 3, direction: 'down', modulus: 6 } as const;
    const rd = asyncResetLogic(dn)!;
    expect(rd.triggerState).toBe(7);
    expect(rd.text).toBe('y2 AND y1 AND y0');
    expect(rd.resetTo).toBe(5);
    expect(rd.clearBits).toEqual([1]);
    expect(rd.presetBits).toEqual([2, 0]);
    const sd = simulateAsyncCounter(dn, 7, 5);
    expect(sd.states).toEqual(['101', '100', '011', '010', '001', '000', '101', '100']);
    expect(sd.rows[5]!.transient).toBe('111');
    expect(md).toContain('`y2 AND y1 AND y0` forza `101` (CLEAR su y1, PRESET su y2 e y0)');
    expect(md).toContain(`Sequenza: ${sd.states.map((s) => `\`${s}\``).join(', ')}.`);
    expect(md).toContain('dopo `000` il contatore va a `111`');
    expect(asyncResetLogic({ width: 3, direction: 'up' })).toBeNull();
  });

  it('interconnessione: mesh, MUX, decoder, bus', () => {
    const mesh = { scheme: 'mesh', registers: 4 } as const;
    expect(selectWidth(4)).toBe(2);
    const init = ['0011', '1100', '0101', '1111'];
    const sim = simulateTransfers(mesh, init, [
      [
        { from: 0, to: 1 },
        { from: 1, to: 0 },
      ],
      [{ from: 2, to: 3 }],
    ]);
    const [c1, c2] = sim.cycles as [(typeof sim.cycles)[number], (typeof sim.cycles)[number]];
    expect(c1.signals.meshSel).toEqual(['01', '00', null, null]);
    expect(c1.signals.load).toEqual([1, 1, 0, 0]);
    expect(c2.signals.meshSel[3]).toBe('10');
    expect(c2.signals.load).toEqual([0, 0, 0, 1]);
    expect(md).toContain(
      'Il MUX di R0 sceglie la sorgente `01` (R1), quello di R1 la sorgente `00` (R0)',
    );
    expect(md).toContain('il MUX di R3 ha selettore `10`, solo `in_R3 = 1`');
    expect(md).toContain(`contenuti iniziali ${init.map((s) => `\`${s}\``).join(', ')}`);
    expect(md).toContain(
      `Contenuti dopo il ciclo 1: ${c1.after.map((s) => `\`${s}\``).join(', ')}`,
    );
    expect(md).toContain(
      `Contenuti dopo il ciclo 2: ${c2.after.map((s) => `\`${s}\``).join(', ')}`,
    );
    // lo scambio usa i valori vecchi
    expect(c1.after.slice(0, 2)).toEqual([init[1], init[0]]);

    const mux = interconnectControl({ scheme: 'mux', registers: 4, fixedDest: 3 }, [
      { from: 2, to: 3 },
    ]);
    expect(mux.sel).toBe('10');
    expect(md).toContain('trasferimento R2 → R3: selettore `10`');

    const dec = interconnectControl({ scheme: 'decoder', registers: 4, fixedSource: 0 }, [
      { from: 0, to: 2 },
    ]);
    expect(dec.dec).toBe('10');
    expect(dec.write).toBe(1);
    expect(md).toContain('R0 → R2: ingresso del decoder `10`, `write = 1`');

    const bus = interconnectControl({ scheme: 'bus', registers: 4 }, [
      { from: 1, to: 2 },
      { from: 1, to: 3 },
    ]);
    expect(bus.da).toEqual([0, 1, 0, 0]);
    expect(bus.load).toEqual([0, 0, 1, 1]);
    expect(md).toContain('`da_R1 = 1` (gli altri `da` a 0), `in_R2 = in_R3 = 1`');
    // due sorgenti sul bus: conflitto
    expect(() =>
      interconnectControl({ scheme: 'bus', registers: 4 }, [
        { from: 0, to: 1 },
        { from: 2, to: 3 },
      ]),
    ).toThrow();
  });

  it('errori tipici: penalità coerenti con le rubriche', async () => {
    const { RUBRICS } = await import('../rubric');
    for (const id of ['REG', 'CNT', 'BUS'] as const) {
      for (const part of RUBRICS[id].parts) {
        for (const it of part.items) {
          expect(md, it.id).toContain(`−${String(it.penalty).replace('.', ',')}%`);
        }
      }
    }
  });
});
