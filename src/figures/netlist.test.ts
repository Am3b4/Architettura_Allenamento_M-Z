import { describe, expect, it } from 'vitest';
import { validateNetlist } from '../engine/circuit';
import type { Component, FlipFlopType, GateType, Netlist } from '../engine/types';
import { layoutNetlist, renderNetlistSvg, type NetlistLayout, type Segment } from './netlist';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EPS = 0.01;
function ok(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
}
const onSeg = (s: Segment, x: number, y: number): boolean =>
  x >= Math.min(s.x1, s.x2) - EPS &&
  x <= Math.max(s.x1, s.x2) + EPS &&
  y >= Math.min(s.y1, s.y2) - EPS &&
  y <= Math.max(s.y1, s.y2) + EPS &&
  Math.abs((s.x2 - s.x1) * (y - s.y1) - (s.y2 - s.y1) * (x - s.x1)) < EPS;
/** Geometric invariants that make the drawing unambiguous (UAC-ENG-11). */
function checkLayout(n: Netlist, L: NetlistLayout): void {
  // Every segment is orthogonal.
  for (const s of L.segments) ok(s.x1 === s.x2 || s.y1 === s.y2, `segmento obliquo ${s.net}`);

  // Connectivity: all pins of a net lie on one connected set of its segments.
  const nets = new Set(L.pins.map((p) => p.net));
  for (const net of nets) {
    const segs = L.segments.filter((s) => s.net === net);
    const parent = segs.map((_, i) => i);
    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 1; j < segs.length; j++) {
        const a = segs[i]!;
        const b = segs[j]!;
        if (
          onSeg(a, b.x1, b.y1) ||
          onSeg(a, b.x2, b.y2) ||
          onSeg(b, a.x1, a.y1) ||
          onSeg(b, a.x2, a.y2)
        ) {
          parent[find(i)] = find(j);
        }
      }
    }
    const roots = new Set<number>();
    for (const p of L.pins.filter((q) => q.net === net)) {
      const k = segs.findIndex((s) => onSeg(s, p.x, p.y));
      ok(k >= 0, `pin ${p.role} ${p.node} del segnale ${net} non collegato`);
      roots.add(find(k));
    }
    ok(roots.size === 1, `segnale ${net} spezzato`);
  }

  // Different nets never overlap or touch except by crossing (no fake junctions).
  for (const a of L.segments) {
    for (const b of L.segments) {
      if (a.net === b.net) continue;
      for (const [x, y] of [
        [b.x1, b.y1],
        [b.x2, b.y2],
      ] as const) {
        ok(!onSeg(a, x, y), `${b.net} tocca ${a.net} in (${x}, ${y})`);
      }
    }
  }
  for (const d of L.dots) {
    const netsHere = new Set(L.segments.filter((s) => onSeg(s, d.x, d.y)).map((s) => s.net));
    ok(netsHere.size === 1, `punto di giunzione ambiguo in (${d.x}, ${d.y})`);
  }

  // No wire enters a component body.
  for (const b of L.boxes.filter((x) => x.kind === 'comp')) {
    for (const s of L.segments) {
      const x1 = Math.min(s.x1, s.x2);
      const x2 = Math.max(s.x1, s.x2);
      const y1 = Math.min(s.y1, s.y2);
      const y2 = Math.max(s.y1, s.y2);
      const inside = x2 > b.x + 1 && x1 < b.x + b.w - 1 && y2 > b.y + 1 && y1 < b.y + b.h - 1;
      ok(!inside, `il filo ${s.net} attraversa ${b.id}`);
    }
  }

  // Boxes do not overlap each other.
  const comps = L.boxes;
  for (let i = 0; i < comps.length; i++) {
    for (let j = i + 1; j < comps.length; j++) {
      const a = comps[i]!;
      const b = comps[j]!;
      const ov = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      ok(!ov, `${a.id} si sovrappone a ${b.id}`);
    }
  }

  // Every component and terminal is drawn.
  for (const c of n.components) expect(L.boxes.some((b) => b.id === c.id)).toBe(true);
  expect(L.width).toBeGreaterThan(0);
  expect(L.height).toBeGreaterThan(0);
}

const GATES: GateType[] = ['and', 'or', 'nand', 'nor', 'xor', 'xnor', 'not'];

function randomNetlist(seed: number, withFf: boolean): Netlist {
  const rnd = mulberry32(seed);
  const pick = <T>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)]!;
  const nIn = 2 + Math.floor(rnd() * 3);
  const inputs = ['a', 'b', 'c', 'd'].slice(0, nIn);
  const comps: Component[] = [];
  const ffQs: string[] = [];
  const ffs: Component[] = [];
  if (withFf) {
    const nFf = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < nFf; k++) ffQs.push(`y${k}`);
  }
  const avail = [...inputs, ...ffQs];
  const nComp = 2 + Math.floor(rnd() * 6);
  for (let k = 0; k < nComp; k++) {
    const r = rnd();
    const out = `n${k}`;
    if (r < 0.12 && avail.length >= 3) {
      const sel = [pick(avail)];
      comps.push({
        kind: 'mux',
        id: `m${k}`,
        select: sel,
        data: [pick(avail), pick([...avail, '1', '0'])],
        output: out,
      });
    } else if (r < 0.18 && avail.length >= 4) {
      const sel = [pick(avail), pick(avail)].filter((x, i, xs) => xs.indexOf(x) === i);
      const data = Array.from({ length: 2 ** sel.length }, () => pick([...avail, '0', '1']));
      comps.push({ kind: 'mux', id: `m${k}`, select: sel, data, output: out });
    } else if (r < 0.22) {
      const ins = [...new Set([pick(avail), pick(avail), pick(avail)])];
      comps.push({
        kind: 'pla',
        id: `p${k}`,
        inputs: ins,
        andPlane: ['1'.padEnd(ins.length, '-'), '0'.padStart(ins.length, '-')],
        orPlane: [[0, 1]],
        outputs: [out],
      });
    } else if (r < 0.25) {
      const addr = [...new Set([pick(avail), pick(avail)])];
      comps.push({
        kind: 'rom',
        id: `r${k}`,
        address: addr,
        words: Array.from({ length: 2 ** addr.length }, (_, i) => (i % 2 ? '1' : '0')),
        outputs: [out],
      });
    } else {
      const type = pick(GATES);
      const ar = type === 'not' ? 1 : 2 + Math.floor(rnd() * 3);
      const ins = Array.from({ length: ar }, () => pick(avail));
      comps.push({ kind: 'gate', id: `g${k}`, type, inputs: ins, output: out });
    }
    avail.push(out);
  }
  const types: FlipFlopType[] = ['D', 'JK', 'T', 'SR'];
  ffQs.forEach((q, k) => {
    const type = pick(types);
    const inputsFf: Record<string, string> = {};
    for (const p of type === 'JK' ? ['J', 'K'] : type === 'SR' ? ['S', 'R'] : [type]) {
      inputsFf[p] = pick(avail);
    }
    const ff: Component = { kind: 'ff', id: `FF${k}`, type, inputs: inputsFf, q };
    if (rnd() < 0.3) ff.qn = `${q}n`;
    if (rnd() < 0.5) ff.init = rnd() < 0.5 ? 'set' : 'reset';
    ffs.push(ff);
  });
  // qn signals may be used by later logic only through extra gates: add one gate using them.
  const qns = ffs.flatMap((f) => (f.kind === 'ff' && f.qn ? [f.qn] : []));
  if (qns.length)
    comps.push({ kind: 'gate', id: 'gq', type: 'or', inputs: [qns[0]!, inputs[0]!], output: 'zq' });
  const outputs = [avail[avail.length - 1]!];
  if (withFf && rnd() < 0.5) outputs.push(ffQs[0]!);
  if (qns.length) outputs.push('zq');
  return { inputs, outputs: [...new Set(outputs)], components: [...comps, ...ffs] };
}

const e4Like: Netlist = {
  inputs: ['a', 'b', 'c', 'd'],
  outputs: ['f'],
  components: [
    { kind: 'gate', id: 'g1', type: 'not', inputs: ['a'], output: 'na' },
    { kind: 'gate', id: 'g2', type: 'and', inputs: ['na', 'b'], output: 't1' },
    { kind: 'gate', id: 'g3', type: 'and', inputs: ['a', 'd'], output: 't2' },
    { kind: 'gate', id: 'g4', type: 'or', inputs: ['t1', 't2'], output: 'u' },
    { kind: 'gate', id: 'g5', type: 'xor', inputs: ['c', 'd'], output: 'v' },
    { kind: 'mux', id: 'm1', select: ['a', 'c'], data: ['u', 'v', 'b', '1'], output: 'f' },
  ],
};

const e3Like: Netlist = {
  inputs: ['A', 'B'],
  outputs: ['Q'],
  components: [
    { kind: 'gate', id: 'g1', type: 'and', inputs: ['B', 'y0'], output: 'd1' },
    { kind: 'gate', id: 'g2', type: 'not', inputs: ['A'], output: 'nA' },
    { kind: 'gate', id: 'g3', type: 'and', inputs: ['nA', 'y1'], output: 'd0' },
    { kind: 'ff', id: 'FF1', type: 'D', inputs: { D: 'd1' }, q: 'y1', init: 'set' },
    { kind: 'ff', id: 'FF0', type: 'D', inputs: { D: 'd0' }, q: 'y0', init: 'reset' },
    { kind: 'gate', id: 'g4', type: 'buf', inputs: ['y1'], output: 'Q' },
  ],
};

const plaNet: Netlist = {
  inputs: ['a', 'b', 'c'],
  outputs: ['Y', 'Z'],
  components: [
    {
      kind: 'pla',
      id: 'P',
      inputs: ['a', 'b', 'c'],
      andPlane: ['1-0', '01-', '-11'],
      orPlane: [
        [0, 1],
        [1, 2],
      ],
      outputs: ['Y', 'Z'],
    },
  ],
};

describe('renderer SVG delle netlist', () => {
  it('disegna un circuito combinatorio con MUX e costanti', () => {
    expect(validateNetlist(e4Like)).toEqual([]);
    const L = layoutNetlist(e4Like);
    checkLayout(e4Like, L);
    const svg = renderNetlistSvg(e4Like);
    expect(svg.startsWith('<svg')).toBe(true);
    for (const c of e4Like.components) expect(svg).toContain(`data-id="${c.id}"`);
    expect(svg).toContain('>f</text>');
  });

  it('disegna FF con clock e set/reset riconoscibili (UAC-FIG-2)', () => {
    expect(validateNetlist(e3Like)).toEqual([]);
    const L = layoutNetlist(e3Like);
    checkLayout(e3Like, L);
    const svg = renderNetlistSvg(e3Like);
    expect(svg.match(/>CLK</g)?.length).toBe(2);
    expect(svg).toContain('>set<');
    expect(svg).toContain('>reset<');
    expect(svg).toContain('>D<');
  });

  it('disegna una PLA con i piani AND/OR', () => {
    const L = layoutNetlist(plaNet);
    checkLayout(plaNet, L);
    const svg = renderNetlistSvg(plaNet);
    expect(svg).toContain('>PLA<');
    // 3 products: crosspoints = literals (2+2+2) + OR connections (2+2).
    expect(svg.match(/stroke-width="1.6"/g)?.length).toBe(10);
  });

  it('rispetta gli invarianti su netlist casuali combinatorie', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const n = randomNetlist(seed, false);
      expect(validateNetlist(n)).toEqual([]);
      checkLayout(n, layoutNetlist(n));
    }
  });

  it('rispetta gli invarianti su netlist casuali sequenziali', () => {
    for (let seed = 1000; seed <= 1150; seed++) {
      const n = randomNetlist(seed, true);
      expect(validateNetlist(n)).toEqual([]);
      checkLayout(n, layoutNetlist(n));
    }
  });

  it('renderNetlistSvg evidenzia i fili attivi quando signals è specificato', () => {
    const svg = renderNetlistSvg(e3Like, { signals: { x: 1, y1: 0, y0: 1, d1: 1, z: 0 } });
    expect(svg).toContain('class="wire-1"');
    expect(svg).toContain('class="wire-0"');
    expect(svg).toContain('class="wire-val-1"');
  });
});
