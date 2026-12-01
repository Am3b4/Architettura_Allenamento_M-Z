// SVG renderer for netlists (UAC-ENG-11, UAC-FIG-1/2). Pure TypeScript: the result is an SVG
// string, no DOM. Layered layout:
//   column 0        = primary inputs, then FF outputs fed back (state variables);
//   columns 1..k    = combinational components by logic level;
//   column k+1      = flip-flops (if any);
//   last column     = netlist outputs.
// Wires are orthogonal: edges spanning several columns get "dummy" nodes, every channel
// between two columns gets vertical tracks (left-edge assignment with ordering constraints),
// FF outputs used by the logic go back to column 0 through lanes below the circuit.
// layoutNetlist() exposes the geometry for the tests; renderNetlistSvg() draws it.

import type { Component, Netlist } from '../engine/types';

type FlipFlop = Extract<Component, { kind: 'ff' }>;
type Gate = Extract<Component, { kind: 'gate' }>;

export interface Segment {
  net: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface LayoutPin {
  net: string;
  x: number;
  y: number;
  /** 'source' = where the signal is generated (input label, component output). */
  role: 'source' | 'sink';
  node: string;
}

export interface LayoutBox {
  /** Component id, or 'in:x' / 'out:x' / 'st:x' for terminals. */
  id: string;
  kind: 'input' | 'state' | 'output' | 'comp';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface NetlistLayout {
  width: number;
  height: number;
  boxes: LayoutBox[];
  segments: Segment[];
  dots: { x: number; y: number }[];
  pins: LayoutPin[];
  /** SVG fragments of the components (shapes and labels), already positioned. */
  shapes: string[];
}

// ---------------------------------------------------------------- constants

const PIN = 16; // vertical distance between pins
const GAP = 14; // vertical gap between nodes of a column
const TRACK = 10; // distance between vertical tracks
const CH_PAD_L = 12; // channel: space before the first track
const CH_PAD_R = 22; // channel: space after the last track (room for constants)
const TERM_W = 12;
const FF_TOP = 24; // room above the FF box (clock)
const FF_BOTTOM = 22; // room below the FF box (set/reset)
const FF_W = 56;
const FF_BOX_H = 56;
const MARGIN = 10;
const FONT = 'system-ui, sans-serif';

const COMMUTATIVE = new Set(['and', 'or', 'nand', 'nor', 'xor', 'xnor']);

const textWidth = (s: string, size = 12): number => Math.ceil(s.length * size * 0.6) + 2;
const esc = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
const r1 = (v: number): string => String(Math.round(v * 10) / 10);
const isConst = (s: string): boolean => s === '0' || s === '1';

// ---------------------------------------------------------------- node model

interface Pin {
  signal: string;
  /** Vertical offset from the node top. For MUX selectors: the lane below the body. */
  dy: number;
  /** Routing key of the net piece this pin belongs to (set while building edges). */
  rk?: string;
}

interface SelectPin {
  signal: string;
  /** Pin position on the slanted bottom edge, relative to the node. */
  px: number;
  edgeDy: number;
  laneDy: number;
}

interface LNode {
  key: string;
  kind: 'input' | 'state' | 'output' | 'dummy' | 'comp';
  col: number;
  w: number;
  h: number;
  x: number;
  y: number;
  comp?: Component;
  signal?: string;
  ins: Pin[];
  outs: Pin[];
  selects?: SelectPin[];
  /** Body rectangle (relative) used by the overlap tests; defaults to the whole node. */
  body?: { dx: number; dy: number; w: number; h: number };
}

function gateSize(g: Gate): { w: number; h: number } {
  if (g.type === 'not' || g.type === 'buf') return { w: 30, h: 20 };
  const h = Math.max(g.inputs.length, 2) * PIN;
  return { w: Math.max(40, h / 2 + 22), h };
}

function makeCompNode(c: Component, col: number): LNode {
  const node: LNode = {
    key: `c:${c.id}`,
    kind: 'comp',
    col,
    w: 0,
    h: 0,
    x: 0,
    y: 0,
    comp: c,
    ins: [],
    outs: [],
  };
  switch (c.kind) {
    case 'gate': {
      const { w, h } = gateSize(c);
      node.w = w;
      node.h = h;
      if (c.inputs.length === 1) node.ins = [{ signal: c.inputs[0]!, dy: h / 2 }];
      else {
        const top = (h - c.inputs.length * PIN) / 2;
        node.ins = c.inputs.map((s, i) => ({ signal: s, dy: top + PIN / 2 + i * PIN }));
      }
      node.outs = [{ signal: c.output, dy: h / 2 }];
      break;
    }
    case 'mux': {
      const k = c.data.length;
      const s = c.select.length;
      const bodyH = k * PIN + 20;
      const w = s >= 3 ? 46 : 38;
      const inset = Math.min(14, bodyH / 5);
      node.w = w;
      node.h = bodyH + 10 + TRACK * s;
      node.body = { dx: 0, dy: inset, w, h: bodyH - 2 * inset };
      node.ins = c.data.map((d, i) => ({ signal: d, dy: 12 + i * PIN }));
      node.selects = c.select.map((sig, j) => {
        const px = Math.round((w * (j + 1)) / (s + 1));
        return {
          signal: sig,
          px,
          edgeDy: bodyH - (inset * px) / w,
          laneDy: bodyH + 10 + TRACK * j,
        };
      });
      // Selector lanes enter from the left like ordinary pins (then turn up to the edge).
      for (const sp of node.selects) node.ins.push({ signal: sp.signal, dy: sp.laneDy });
      node.outs = [{ signal: c.output, dy: bodyH / 2 }];
      break;
    }
    case 'rom': {
      const n = Math.max(c.address.length, c.outputs.length);
      node.w = 64;
      node.h = n * PIN + 24;
      node.ins = c.address.map((s, i) => ({ signal: s, dy: 20 + i * PIN }));
      node.outs = c.outputs.map((s, j) => ({ signal: s, dy: 20 + j * PIN }));
      break;
    }
    case 'pla': {
      const g = plaGeometry(c);
      node.w = g.w;
      node.h = g.h;
      node.ins = c.inputs.map((s, i) => ({ signal: s, dy: g.inY[i]! }));
      node.outs = c.outputs.map((s, k) => ({ signal: s, dy: g.outY[k]! }));
      break;
    }
    case 'ff': {
      const pins = Object.keys(c.inputs);
      node.w = FF_W;
      node.h = FF_TOP + FF_BOX_H + FF_BOTTOM;
      node.body = { dx: 0, dy: FF_TOP, w: FF_W, h: FF_BOX_H };
      const pinDy = pins.length === 1 ? [FF_TOP + 16] : [FF_TOP + 16, FF_TOP + 40];
      node.ins = pins.map((p, i) => ({ signal: c.inputs[p]!, dy: pinDy[i]! }));
      node.outs = [{ signal: c.q, dy: FF_TOP + 16 }];
      if (c.qn !== undefined) node.outs.push({ signal: c.qn, dy: FF_TOP + 40 });
      break;
    }
  }
  return node;
}

// ---------------------------------------------------------------- PLA geometry

interface PlaGeometry {
  w: number;
  h: number;
  inY: number[];
  outY: number[];
  litX: { t: number; c: number }[];
  prodY: number[];
  andRight: number;
  orX: number[];
  planeTop: number;
  andBottom: number;
}

function plaGeometry(c: Extract<Component, { kind: 'pla' }>): PlaGeometry {
  const m = c.inputs.length;
  const p = c.andPlane.length;
  const r = c.outputs.length;
  const inY = c.inputs.map((_, i) => 12 + 14 * i);
  const planeTop = 12 + 14 * m;
  const litX = c.inputs.map((_, i) => ({ t: 22 + 26 * i, c: 34 + 26 * i }));
  const prodY = c.andPlane.map((_, j) => planeTop + 14 + PIN * j);
  const andBottom = planeTop + 14 + PIN * p;
  const andRight = 22 + 26 * m + 4;
  // Output 0 is the rightmost vertical and turns first, so the outputs leave top to bottom
  // in their order without crossing.
  const orX = c.outputs.map((_, k) => andRight + 30 + 16 * (r - 1 - k));
  const outY = c.outputs.map((_, k) => andBottom + 26 + 14 * k);
  const w = andRight + 30 + 16 * r + 26;
  const h = andBottom + 26 + 14 * r + 4;
  return { w, h, inY, outY, litX, prodY, andRight, orX, planeTop, andBottom };
}

// ---------------------------------------------------------------- layout

interface Group {
  rk: string;
  net: string;
  left: number; // y of the left point
  rights: number[];
  track?: number;
}

/** Isotonic regression (pool adjacent violators): nondecreasing fit of `target`. */
function isotonic(target: number[], weight: number[]): number[] {
  const blocks: { sum: number; w: number; n: number }[] = [];
  target.forEach((t, i) => {
    blocks.push({ sum: t * weight[i]!, w: weight[i]!, n: 1 });
    while (blocks.length > 1) {
      const b = blocks[blocks.length - 1]!;
      const a = blocks[blocks.length - 2]!;
      if (a.sum / a.w <= b.sum / b.w) break;
      blocks.splice(blocks.length - 2, 2, { sum: a.sum + b.sum, w: a.w + b.w, n: a.n + b.n });
    }
  });
  const out: number[] = [];
  for (const b of blocks) for (let k = 0; k < b.n; k++) out.push(b.sum / b.w);
  return out;
}

/** Compute the full geometry of a netlist drawing. Throws on combinational cycles. */
export function layoutNetlist(n: Netlist): NetlistLayout {
  const comps = n.components;
  const ffs = comps.filter((c): c is FlipFlop => c.kind === 'ff');
  const combComps = comps.filter((c) => c.kind !== 'ff');
  const inputSet = new Set(n.inputs);
  const ffOf = new Map<string, FlipFlop>();
  for (const f of ffs) {
    ffOf.set(f.q, f);
    if (f.qn !== undefined) ffOf.set(f.qn, f);
  }
  const driver = new Map<string, Component>();
  for (const c of combComps) {
    const outs = c.kind === 'gate' || c.kind === 'mux' ? [c.output] : c.outputs;
    for (const o of outs) driver.set(o, c);
  }

  // Logic levels.
  const level = new Map<string, number>();
  const visiting = new Set<string>();
  const sigLevel = (s: string): number => {
    if (isConst(s) || inputSet.has(s) || ffOf.has(s)) return 0;
    const c = driver.get(s);
    if (!c) throw new Error(`Il segnale "${s}" non ha nessuna sorgente.`);
    return compLevel(c);
  };
  const compLevel = (c: Component): number => {
    const hit = level.get(c.id);
    if (hit !== undefined) return hit;
    if (visiting.has(c.id)) throw new Error(`Ciclo combinatorio sul componente ${c.id}.`);
    visiting.add(c.id);
    const ins =
      c.kind === 'gate' || c.kind === 'pla'
        ? c.inputs
        : c.kind === 'mux'
          ? [...c.select, ...c.data]
          : c.kind === 'rom'
            ? c.address
            : [];
    const l = 1 + Math.max(0, ...ins.map(sigLevel));
    visiting.delete(c.id);
    level.set(c.id, l);
    return l;
  };
  let maxComb = 0;
  for (const c of combComps) maxComb = Math.max(maxComb, compLevel(c));
  const ffCol = ffs.length > 0 ? maxComb + 1 : -1;
  const outCol = (ffs.length > 0 ? ffCol : maxComb) + 1;
  const nCols = outCol + 1;

  // Nodes.
  const nodes = new Map<string, LNode>();
  const cols: LNode[][] = Array.from({ length: nCols }, () => []);
  const add = (node: LNode): LNode => {
    nodes.set(node.key, node);
    cols[node.col]!.push(node);
    return node;
  };
  for (const s of n.inputs) {
    add({
      key: `in:${s}`,
      kind: 'input',
      col: 0,
      w: TERM_W,
      h: PIN,
      x: 0,
      y: 0,
      signal: s,
      ins: [],
      outs: [{ signal: s, dy: PIN / 2, rk: `in>${s}` }],
    });
  }
  for (const c of combComps) add(makeCompNode(c, compLevel(c)));
  for (const f of ffs) add(makeCompNode(f, ffCol));
  for (const o of n.outputs) {
    add({
      key: `out:${o}`,
      kind: 'output',
      col: outCol,
      w: TERM_W,
      h: PIN,
      x: 0,
      y: 0,
      signal: o,
      ins: [{ signal: o, dy: PIN / 2 }],
      outs: [],
    });
  }
  for (const node of nodes.values()) {
    if (node.kind === 'comp') for (const p of node.outs) p.rk = `${node.key}>${p.signal}`;
  }

  // State terminals (column 0), created on demand, then sorted in FF order.
  const fedBack = new Set<string>();
  const stateNode = (s: string): LNode => {
    fedBack.add(s);
    const key = `st:${s}`;
    return (
      nodes.get(key) ??
      add({
        key,
        kind: 'state',
        col: 0,
        w: TERM_W,
        h: PIN,
        x: 0,
        y: 0,
        signal: s,
        ins: [],
        outs: [{ signal: s, dy: PIN / 2, rk: `st>${s}` }],
      })
    );
  };

  // Edges: resolve the source of every sink pin, add dummies for long edges.
  // Neighbours with the relative height of the pin on the neighbour (for tie-breaking).
  type Nb = { node: LNode; frac: number };
  const preds = new Map<LNode, Nb[]>();
  const succs = new Map<LNode, Nb[]>();
  const link = (a: LNode, aDy: number, b: LNode, bDy: number): void => {
    (succs.get(a) ?? succs.set(a, []).get(a)!).push({ node: b, frac: bDy / b.h });
    (preds.get(b) ?? preds.set(b, []).get(b)!).push({ node: a, frac: aDy / a.h });
  };
  const dummies = new Map<string, LNode>();
  const sinkNodes = [...nodes.values()].filter((x) => x.ins.length > 0);
  for (const node of sinkNodes) {
    for (const pin of node.ins) {
      const s = pin.signal;
      if (isConst(s)) continue;
      let src: LNode;
      if (inputSet.has(s)) src = nodes.get(`in:${s}`)!;
      else if (ffOf.has(s)) {
        src = node.col > ffCol ? nodes.get(`c:${ffOf.get(s)!.id}`)! : stateNode(s);
      } else {
        const d = driver.get(s);
        if (!d) throw new Error(`Il segnale "${s}" non ha nessuna sorgente.`);
        src = nodes.get(`c:${d.id}`)!;
      }
      const rk = src.outs.find((p) => p.signal === s)!.rk!;
      pin.rk = rk;
      let prev = src;
      for (let col = src.col + 1; col < node.col; col++) {
        const dk = `d:${rk}:${col}`;
        let dn = dummies.get(dk);
        if (!dn) {
          dn = add({
            key: dk,
            kind: 'dummy',
            col,
            w: 0,
            h: 12,
            x: 0,
            y: 0,
            signal: s,
            ins: [{ signal: s, dy: 6, rk }],
            outs: [{ signal: s, dy: 6, rk }],
          });
          dummies.set(dk, dn);
          link(prev, prev === src ? src.outs.find((p) => p.rk === rk)!.dy : 6, dn, 6);
        }
        prev = dn;
      }
      link(prev, prev === src ? src.outs.find((p) => p.rk === rk)!.dy : 6, node, pin.dy);
    }
  }

  // Column 0 order: inputs (netlist order), then state terminals in FF order.
  const stateOrder: string[] = [];
  for (const f of ffs) {
    stateOrder.push(f.q);
    if (f.qn !== undefined) stateOrder.push(f.qn);
  }
  cols[0]!.sort((a, b) => {
    const ka =
      a.kind === 'input' ? n.inputs.indexOf(a.signal!) : 1000 + stateOrder.indexOf(a.signal!);
    const kb =
      b.kind === 'input' ? n.inputs.indexOf(b.signal!) : 1000 + stateOrder.indexOf(b.signal!);
    return ka - kb;
  });

  // Crossing reduction: barycenter sweeps.
  const pos = new Map<LNode, number>();
  const index = (c: number): void => cols[c]!.forEach((node, i) => pos.set(node, i));
  cols.forEach((_, c) => index(c));
  const sortBy = (c: number, nb: Map<LNode, Nb[]>): void => {
    const col = cols[c]!;
    const bary = new Map<LNode, number>();
    for (const node of col) {
      const ns = nb.get(node) ?? [];
      bary.set(
        node,
        ns.length
          ? ns.reduce((a, x) => a + pos.get(x.node)! + 0.9 * x.frac, 0) / ns.length
          : pos.get(node)! + 0.45,
      );
    }
    col.sort((a, b) => bary.get(a)! - bary.get(b)!);
    if (c === ffCol) {
      // FFs keep the netlist order (MSB on top) among the slots they occupy.
      const slots = col.map((x, i) => (x.comp?.kind === 'ff' ? i : -1)).filter((i) => i >= 0);
      const ordered = ffs.map((f) => nodes.get(`c:${f.id}`)!);
      slots.forEach((slot, k) => (col[slot] = ordered[k]!));
    }
    index(c);
  };
  for (let it = 0; it < 4; it++) {
    for (let c = 1; c < nCols; c++) sortBy(c, preds);
    for (let c = nCols - 2; c >= 1; c--) sortBy(c, succs);
  }

  // Vertical placement.
  const stack = (col: LNode[]): void => {
    let y = 0;
    for (const node of col) {
      node.y = y;
      y += node.h + GAP;
    }
  };
  cols.forEach(stack);
  const leftPointY = (c: number, rk: string): number | undefined => {
    for (const node of cols[c] ?? [])
      for (const p of node.outs) if (p.rk === rk) return node.y + p.dy;
    return undefined;
  };
  const place = (col: LNode[], desired: (node: LNode) => number | undefined): void => {
    if (col.length === 0) return;
    const offsets: number[] = [];
    let o = 0;
    for (const node of col) {
      offsets.push(o);
      o += node.h + GAP;
    }
    const target: number[] = [];
    const weight: number[] = [];
    col.forEach((node, i) => {
      const d = desired(node);
      target.push((d ?? node.y) - offsets[i]!);
      weight.push(d === undefined ? 0.01 : node.kind === 'dummy' ? 0.5 : 1);
    });
    const z = isotonic(target, weight);
    col.forEach((node, i) => (node.y = z[i]! + offsets[i]!));
  };
  const sortCommutative = (c: number): void => {
    for (const node of cols[c]!) {
      const comp = node.comp;
      if (comp?.kind !== 'gate' || !COMMUTATIVE.has(comp.type) || node.ins.length < 2) continue;
      const ys = node.ins.map((p) => ({ p, y: p.rk ? (leftPointY(c - 1, p.rk) ?? 0) : 0 }));
      const dys = node.ins.map((p) => p.dy);
      ys.sort((a, b) => a.y - b.y);
      node.ins = ys.map((e, i) => ({ ...e.p, dy: dys[i]! }));
    }
  };
  const mean = (xs: number[]): number | undefined =>
    xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined;
  for (let it = 0; it < 4; it++) {
    for (let c = 1; c < nCols; c++) {
      sortCommutative(c);
      place(cols[c]!, (node) => {
        const ds: number[] = [];
        for (const p of node.ins) {
          const y = p.rk ? leftPointY(c - 1, p.rk) : undefined;
          if (y !== undefined) ds.push(y - p.dy);
        }
        return mean(ds);
      });
    }
    for (let c = nCols - 2; c >= 0; c--) {
      place(cols[c]!, (node) => {
        const ds: number[] = [];
        for (const p of node.outs) {
          for (const nx of cols[c + 1]!)
            for (const q of nx.ins) if (q.rk === p.rk) ds.push(nx.y + q.dy - p.dy);
        }
        return mean(ds);
      });
    }
  }
  for (let c = 1; c < nCols; c++) sortCommutative(c);
  const allNodes = [...nodes.values()];
  const minY = Math.min(...allNodes.map((x) => x.y));
  const top = MARGIN + 6;
  for (const node of allNodes) node.y = Math.round(node.y - minY + top);

  // Channel groups and track assignment.
  const channels: Group[][] = [];
  for (let c = 0; c < nCols - 1; c++) {
    for (let attempt = 0; ; attempt++) {
      const groups = new Map<string, Group>();
      for (const node of cols[c]!) {
        for (const p of node.outs) {
          if (!p.rk) continue;
          groups.set(p.rk, { rk: p.rk, net: p.signal, left: node.y + p.dy, rights: [] });
        }
      }
      for (const node of cols[c + 1]!) {
        for (const p of node.ins)
          if (p.rk && groups.has(p.rk)) groups.get(p.rk)!.rights.push(node.y + p.dy);
      }
      const list = [...groups.values()].filter((g) => g.rights.length > 0);
      const conflict = assignTracks(list);
      if (conflict === undefined || attempt >= 20) {
        channels.push(list);
        break;
      }
      // Two nets cross at the same height on both sides: move the right node (and the ones
      // below it) down a little and route the channel again.
      const col = cols[c + 1]!;
      const k = col.findIndex((x) => x.ins.some((p) => x.y + p.dy === conflict));
      for (const x of col.slice(Math.max(k, 0))) x.y += 6;
    }
  }

  // Feedback signals (FF outputs used by the logic), sorted by pin y.
  const fb = [...fedBack]
    .map((s) => {
      const ffNode = nodes.get(`c:${ffOf.get(s)!.id}`)!;
      const pin = ffNode.outs.find((p) => p.signal === s)!;
      return { s, ffNode, y: ffNode.y + pin.dy };
    })
    .sort((a, b) => a.y - b.y);
  const m = fb.length;

  // Horizontal geometry.
  const colW = cols.map((col) =>
    Math.max(0, ...col.filter((x) => x.kind !== 'dummy').map((x) => x.w)),
  );
  const inLabelW = Math.max(0, ...n.inputs.map((s) => textWidth(s)));
  const stLabelW = Math.max(0, ...[...fedBack].map((s) => textWidth(s, 11)));
  const fbLeftW = m > 0 ? MARGIN + TRACK * m + 6 : 0;
  const x0 = MARGIN + Math.max(inLabelW + 6, fbLeftW + stLabelW + 6);
  const fbZone = m > 0 ? 22 + TRACK * m : 0;
  const colX: number[] = [];
  const chStart: number[] = [];
  let x = x0;
  for (let c = 0; c < nCols; c++) {
    colX.push(x);
    const right = x + colW[c]!;
    chStart.push(right + (c === ffCol ? fbZone : 0));
    if (c < nCols - 1) {
      const nt = Math.max(0, ...channels[c]!.map((g) => (g.track ?? -1) + 1));
      x = chStart[c]! + CH_PAD_L + TRACK * Math.max(nt - 1, 0) + CH_PAD_R;
    }
  }
  for (const node of allNodes) {
    node.x = colX[node.col]!;
    if (node.kind === 'dummy') node.w = colW[node.col]!;
  }
  const outLabelW = Math.max(0, ...n.outputs.map((s) => textWidth(s)));
  const width = Math.ceil(colX[nCols - 1]! + colW[nCols - 1]! + 6 + outLabelW + MARGIN);

  // Wires.
  const segments: Segment[] = [];
  const dots: { x: number; y: number }[] = [];
  const seg = (net: string, xa: number, ya: number, xb: number, yb: number): void => {
    if (xa === xb && ya === yb) return;
    segments.push({ net, x1: xa, y1: ya, x2: xb, y2: yb });
  };
  const pins: LayoutPin[] = [];

  for (const node of allNodes) {
    const right = colX[node.col]! + colW[node.col]!;
    if (node.kind === 'dummy') {
      seg(node.signal!, node.x, node.y + 6, right, node.y + 6);
      continue;
    }
    for (const p of node.outs) {
      const used = channels[node.col]?.some((g) => g.rk === p.rk) || fedBack.has(p.signal);
      if (!used) continue;
      const y = node.y + p.dy;
      pins.push({ net: p.signal, x: node.x + node.w, y, role: 'source', node: node.key });
      seg(p.signal, node.x + node.w, y, right, y);
    }
    for (const p of node.ins) {
      if (node.selects?.some((sp) => sp.laneDy === p.dy)) continue;
      if (isConst(p.signal)) continue;
      pins.push({ net: p.signal, x: node.x, y: node.y + p.dy, role: 'sink', node: node.key });
    }
    for (const sp of node.selects ?? []) {
      const ly = node.y + sp.laneDy;
      const ex = node.x + sp.px;
      const ey = node.y + sp.edgeDy;
      if (isConst(sp.signal)) continue;
      seg(sp.signal, node.x, ly, ex, ly);
      seg(sp.signal, ex, ly, ex, ey);
      pins.push({ net: sp.signal, x: ex, y: ey, role: 'sink', node: node.key });
    }
  }

  channels.forEach((groups, c) => {
    const right = colX[c]! + colW[c]!;
    const xs = chStart[c]!;
    const xe = colX[c + 1]!;
    for (const g of groups) {
      if (xs > right) seg(g.net, right, g.left, xs, g.left);
      const ys = [g.left, ...g.rights];
      const lo = Math.min(...ys);
      const hi = Math.max(...ys);
      if (lo === hi) {
        seg(g.net, xs, g.left, xe, g.left);
        continue;
      }
      const xt = xs + CH_PAD_L + TRACK * g.track!;
      seg(g.net, xs, g.left, xt, g.left);
      seg(g.net, xt, lo, xt, hi);
      for (const y of g.rights) seg(g.net, xt, y, xe, y);
      for (const y of new Set(ys)) {
        const deg =
          (y > lo ? 1 : 0) +
          (y < hi ? 1 : 0) +
          (y === g.left ? 1 : 0) +
          (g.rights.includes(y) ? 1 : 0);
        if (deg >= 3) dots.push({ x: xt, y });
      }
    }
  });

  // Feedback loops.
  const contentBottom = Math.max(...allNodes.map((x) => x.y + x.h));
  fb.forEach((f, i) => {
    const right = colX[ffCol]! + colW[ffCol]!;
    const xf = right + 18 + TRACK * (m - 1 - i);
    const lane = contentBottom + 14 + TRACK * (m - 1 - i);
    const xb = MARGIN + TRACK * i;
    const term = nodes.get(`st:${f.s}`)!;
    const ty = term.y + PIN / 2;
    const forward = channels[ffCol]?.some((g) => g.rk === `${f.ffNode.key}>${f.s}`);
    if (forward) dots.push({ x: xf, y: f.y });
    else seg(f.s, right, f.y, xf, f.y);
    seg(f.s, xf, f.y, xf, lane);
    seg(f.s, xf, lane, xb, lane);
    seg(f.s, xb, lane, xb, ty);
    seg(f.s, xb, ty, term.x, ty);
  });
  const height = Math.ceil(
    (m > 0 ? contentBottom + 14 + TRACK * (m - 1) : contentBottom) + MARGIN + 4,
  );

  // Terminals' own wires and pins.
  for (const node of allNodes) {
    if (node.kind === 'input' || node.kind === 'state') {
      const y = node.y + PIN / 2;
      seg(node.signal!, node.x, y, node.x + node.w, y);
      if (node.kind === 'input')
        pins.push({ net: node.signal!, x: node.x, y, role: 'source', node: node.key });
    }
    if (node.kind === 'output') {
      const y = node.y + PIN / 2;
      seg(node.signal!, node.x, y, node.x + node.w, y);
    }
  }

  const boxes: LayoutBox[] = allNodes
    .filter((x) => x.kind !== 'dummy')
    .map((x) => {
      const b = x.body ?? { dx: 0, dy: 0, w: x.w, h: x.h };
      return {
        id: x.comp ? x.comp.id : x.key,
        kind: x.kind as LayoutBox['kind'],
        x: x.x + b.dx,
        y: x.y + b.dy,
        w: b.w,
        h: b.h,
      };
    });

  const shapes = allNodes.filter((x) => x.kind !== 'dummy').map((x) => drawNode(x));
  return { width, height, boxes, segments, dots, pins, shapes };
}

/**
 * Left-edge track assignment. Constraint: when the left point of A and a right point of B
 * share the same y, A's track must be left of B's (otherwise their stubs would overlap).
 */
function assignTracks(groups: Group[]): number | undefined {
  const needs = groups.filter((g) => g.rights.some((y) => y !== g.left));
  const before = new Map<Group, Set<Group>>(); // before.get(B) = groups that must be left of B
  for (const a of needs) {
    for (const b of needs) {
      if (a !== b && b.rights.includes(a.left)) {
        (before.get(b) ?? before.set(b, new Set()).get(b)!).add(a);
      }
    }
  }
  const span = (g: Group): [number, number] => {
    const ys = [g.left, ...g.rights];
    return [Math.min(...ys), Math.max(...ys)];
  };
  const tracks: [number, number][][] = [];
  const done = new Set<Group>();
  const pending = [...needs].sort((a, b) => span(a)[0] - span(b)[0]);
  while (pending.length > 0) {
    // Next group whose predecessors are all placed (or the first one, breaking a cycle).
    const idx = pending.findIndex((g) => [...(before.get(g) ?? [])].every((p) => done.has(p)));
    if (idx < 0) {
      // Cycle: report the y of a right point that must move.
      const g = pending[0]!;
      const p = [...(before.get(g) ?? [])].find((q) => !done.has(q))!;
      return p.left;
    }
    const g = pending.splice(idx, 1)[0]!;
    const minTrack = Math.max(
      0,
      ...[...(before.get(g) ?? [])].filter((p) => done.has(p)).map((p) => p.track! + 1),
    );
    const [lo, hi] = span(g);
    let t = minTrack;
    while (tracks[t]?.some(([a, b]) => lo <= b + 4 && hi >= a - 4)) t++;
    (tracks[t] ??= []).push([lo, hi]);
    g.track = t;
    done.add(g);
  }
  return undefined;
}

// ---------------------------------------------------------------- drawing

const line = (xa: number, ya: number, xb: number, yb: number): string =>
  `<line x1="${r1(xa)}" y1="${r1(ya)}" x2="${r1(xb)}" y2="${r1(yb)}"/>`;
const text = (
  x: number,
  y: number,
  s: string,
  opts: { size?: number; anchor?: 'start' | 'middle' | 'end'; over?: boolean } = {},
): string => {
  const size = opts.size ?? 12;
  const anchor = opts.anchor ?? 'start';
  let out = `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}" text-anchor="${anchor}" stroke="none" fill="currentColor">${esc(s)}</text>`;
  if (opts.over) {
    // Overline drawn by hand (text-decoration is not reliable in SVG).
    const w = textWidth(s, size) - 2;
    const x1 = anchor === 'start' ? x : anchor === 'middle' ? x - w / 2 : x - w;
    out += `<line x1="${r1(x1)}" y1="${r1(y - size * 0.85)}" x2="${r1(x1 + w)}" y2="${r1(y - size * 0.85)}" stroke-width="1"/>`;
  }
  return out;
};
const bubble = (cx: number, cy: number): string =>
  `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="3" fill="var(--figure-bg, #fff)"/>`;

function drawGate(node: LNode, g: Gate): string {
  const { x, y, w, h } = node;
  const neg = g.type === 'nand' || g.type === 'nor' || g.type === 'xnor' || g.type === 'not';
  const bodyR = neg ? x + w - 6 : x + w;
  const parts: string[] = [];
  const midY = y + h / 2;
  switch (g.type) {
    case 'not':
    case 'buf':
      parts.push(
        `<path d="M${r1(x)} ${r1(y)} L${r1(bodyR)} ${r1(midY)} L${r1(x)} ${r1(y + h)} Z"/>`,
      );
      break;
    case 'and':
    case 'nand': {
      const rad = h / 2;
      const flat = bodyR - rad;
      parts.push(
        `<path d="M${r1(x)} ${r1(y)} H${r1(flat)} A${r1(rad)} ${r1(rad)} 0 0 1 ${r1(flat)} ${r1(y + h)} H${r1(x)} Z"/>`,
      );
      break;
    }
    default: {
      // or / nor / xor / xnor
      const xorShift = g.type === 'xor' || g.type === 'xnor' ? 6 : 0;
      const bx = x + xorShift;
      const len = bodyR - bx;
      parts.push(
        `<path d="M${r1(bx)} ${r1(y)} Q${r1(bx + len * 0.6)} ${r1(y)} ${r1(bodyR)} ${r1(midY)} Q${r1(bx + len * 0.6)} ${r1(y + h)} ${r1(bx)} ${r1(y + h)} Q${r1(bx + 16)} ${r1(midY)} ${r1(bx)} ${r1(y)} Z"/>`,
      );
      if (xorShift) {
        parts.push(
          `<path d="M${r1(x)} ${r1(y)} Q${r1(x + 16)} ${r1(midY)} ${r1(x)} ${r1(y + h)}" fill="none"/>`,
        );
      }
      // Input stubs up to the curved back.
      for (const p of node.ins) {
        const t = p.dy / h;
        const depth = 32 * t * (1 - t);
        if (depth > 0.5) parts.push(line(x, y + p.dy, x + depth, y + p.dy));
      }
    }
  }
  if (neg) parts.push(bubble(x + w - 3, midY));
  return parts.join('');
}

function drawMux(node: LNode, c: Extract<Component, { kind: 'mux' }>): string {
  const { x, y, w } = node;
  const b = node.body!;
  const inset = b.dy;
  const bodyH = b.h + 2 * inset;
  const s = c.select.length;
  const parts = [
    `<path d="M${r1(x)} ${r1(y)} L${r1(x + w)} ${r1(y + inset)} L${r1(x + w)} ${r1(y + bodyH - inset)} L${r1(x)} ${r1(y + bodyH)} Z"/>`,
  ];
  c.data.forEach((_, i) => {
    parts.push(text(x + 3, y + 12 + i * PIN + 3.5, i.toString(2).padStart(s, '0'), { size: 9 }));
  });
  parts.push(text(x + w - 3, y + inset + 9, 'MUX', { size: 7, anchor: 'end' }));
  node.selects!.forEach((sp, j) => {
    parts.push(text(x + sp.px, y + sp.edgeDy - 3, `s${s - 1 - j}`, { size: 8, anchor: 'middle' }));
    if (isConst(sp.signal))
      parts.push(text(x + sp.px, y + sp.edgeDy + 12, sp.signal, { size: 11, anchor: 'middle' }));
  });
  return parts.join('');
}

function drawRom(node: LNode, c: Extract<Component, { kind: 'rom' }>): string {
  const { x, y, w, h } = node;
  const parts = [`<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"/>`];
  parts.push(
    text(x + w / 2, y + 12, `ROM ${2 ** c.address.length}×${c.outputs.length}`, {
      size: 10,
      anchor: 'middle',
    }),
  );
  c.address.forEach((_, i) =>
    parts.push(text(x + 3, y + 20 + i * PIN + 3.5, `a${c.address.length - 1 - i}`, { size: 9 })),
  );
  c.outputs.forEach((_, j) =>
    parts.push(
      text(x + w - 3, y + 20 + j * PIN + 3.5, `d${c.outputs.length - 1 - j}`, {
        size: 9,
        anchor: 'end',
      }),
    ),
  );
  return parts.join('');
}

function drawPla(node: LNode, c: Extract<Component, { kind: 'pla' }>): string {
  const g = plaGeometry(c);
  const { x, y, w, h } = node;
  const X = (v: number): number => x + v;
  const Y = (v: number): number => y + v;
  const parts = [
    `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" stroke-dasharray="3 3" stroke-width="0.8"/>`,
  ];
  parts.push(text(X(w - 4), Y(10), 'PLA', { size: 9, anchor: 'end' }));
  const planeBottom = g.andBottom - 6;
  // Input lines: horizontal to the complement column, true and complemented verticals.
  c.inputs.forEach((name, i) => {
    const { t, c: cx } = g.litX[i]!;
    const yi = Y(g.inY[i]!);
    parts.push(line(x, yi, X(cx), yi));
    parts.push(
      `<circle cx="${r1(X(t))}" cy="${r1(yi)}" r="2.2" fill="currentColor" stroke="none"/>`,
    );
    parts.push(line(X(t), yi, X(t), Y(planeBottom)));
    parts.push(
      `<path d="M${r1(X(cx) - 4)} ${r1(yi)} L${r1(X(cx) + 4)} ${r1(yi)} L${r1(X(cx))} ${r1(yi + 7)} Z"/>`,
    );
    parts.push(bubble(X(cx), yi + 10));
    parts.push(line(X(cx), yi + 13, X(cx), Y(planeBottom)));
    parts.push(text(X(t), Y(g.andBottom + 6), name, { size: 9, anchor: 'middle' }));
    parts.push(text(X(cx), Y(g.andBottom + 6), name, { size: 9, anchor: 'middle', over: true }));
  });
  // Product lines, AND glyphs, crosspoints.
  const orRight = Math.max(...g.orX) + 8;
  c.andPlane.forEach((pat, j) => {
    const py = Y(g.prodY[j]!);
    parts.push(line(X(g.litX[0]!.t - 8), py, X(g.andRight), py));
    const ax = X(g.andRight);
    parts.push(
      `<path d="M${r1(ax)} ${r1(py - 5)} H${r1(ax + 6)} A5 5 0 0 1 ${r1(ax + 6)} ${r1(py + 5)} H${r1(ax)} Z"/>`,
    );
    parts.push(line(ax + 11, py, X(orRight), py));
    for (let i = 0; i < pat.length; i++) {
      if (pat[i] === '-') continue;
      const lx = pat[i] === '1' ? g.litX[i]!.t : g.litX[i]!.c;
      parts.push(cross(X(lx), py));
    }
    c.orPlane.forEach((row, k) => {
      if (row.includes(j)) parts.push(cross(X(g.orX[k]!), py));
    });
  });
  // Output verticals with OR glyphs, then right to the pins.
  c.outputs.forEach((_, k) => {
    const ox = X(g.orX[k]!);
    const oy = Y(g.outY[k]!);
    const glyphTop = Y(planeBottom + 2);
    parts.push(line(ox, Y(g.planeTop + 8), ox, glyphTop));
    // Small OR glyph pointing down.
    parts.push(
      `<path d="M${r1(ox - 6)} ${r1(glyphTop)} Q${r1(ox)} ${r1(glyphTop + 4)} ${r1(ox + 6)} ${r1(glyphTop)} Q${r1(ox + 6)} ${r1(glyphTop + 9)} ${r1(ox)} ${r1(glyphTop + 13)} Q${r1(ox - 6)} ${r1(glyphTop + 9)} ${r1(ox - 6)} ${r1(glyphTop)} Z"/>`,
    );
    parts.push(line(ox, glyphTop + 13, ox, oy));
    parts.push(line(ox, oy, x + w, oy));
  });
  parts.push(text(X(g.litX[0]!.t - 8), Y(g.planeTop + 4), 'AND', { size: 8 }));
  parts.push(text(X(Math.min(...g.orX) - 6), Y(g.planeTop + 4), 'OR', { size: 8 }));
  return parts.join('');
}

const cross = (cx: number, cy: number): string =>
  `<path d="M${r1(cx - 3)} ${r1(cy - 3)} L${r1(cx + 3)} ${r1(cy + 3)} M${r1(cx - 3)} ${r1(cy + 3)} L${r1(cx + 3)} ${r1(cy - 3)}" stroke-width="1.6"/>`;

function drawFf(node: LNode, f: FlipFlop): string {
  const x = node.x;
  const top = node.y + FF_TOP;
  const parts = [`<rect x="${r1(x)}" y="${r1(top)}" width="${FF_W}" height="${FF_BOX_H}"/>`];
  const pinNames = Object.keys(f.inputs);
  node.ins.forEach((p, i) =>
    parts.push(text(x + 4, node.y + p.dy + 4, pinNames[i]!, { size: 11 })),
  );
  parts.push(text(x + FF_W - 4, top + 16 + 4, 'Q', { size: 11, anchor: 'end' }));
  if (f.qn !== undefined)
    parts.push(text(x + FF_W - 4, top + 40 + 4, 'Q', { size: 11, anchor: 'end', over: true }));
  parts.push(text(x + FF_W / 2, top + FF_BOX_H / 2 + 4, f.id, { size: 9, anchor: 'middle' }));
  // Clock: triangle on the top edge and a stub labelled CLK.
  const cx = x + FF_W / 2;
  parts.push(
    `<path d="M${r1(cx - 5)} ${r1(top)} L${r1(cx)} ${r1(top + 7)} L${r1(cx + 5)} ${r1(top)}" fill="none"/>`,
  );
  parts.push(line(cx, top, cx, top - 10));
  parts.push(text(cx, top - 13, 'CLK', { size: 9, anchor: 'middle' }));
  if (f.init) {
    const bottom = top + FF_BOX_H;
    parts.push(line(cx, bottom, cx, bottom + 7));
    parts.push(text(cx, bottom + 17, f.init, { size: 9, anchor: 'middle' }));
  }
  // Output names next to the pins.
  for (const p of node.outs)
    parts.push(text(x + FF_W + 3, node.y + p.dy - 3, p.signal, { size: 10 }));
  return parts.join('');
}

function drawNode(node: LNode): string {
  const id = node.comp ? node.comp.id : node.key;
  let inner = '';
  if (node.kind === 'input')
    inner = text(node.x - 4, node.y + PIN / 2 + 4, node.signal!, { anchor: 'end' });
  else if (node.kind === 'state')
    inner = text(node.x - 2, node.y + PIN / 2 - 4, node.signal!, { size: 11, anchor: 'end' });
  else if (node.kind === 'output')
    inner = text(node.x + node.w + 4, node.y + PIN / 2 + 4, node.signal!);
  else {
    const c = node.comp!;
    inner =
      c.kind === 'gate'
        ? drawGate(node, c)
        : c.kind === 'mux'
          ? drawMux(node, c)
          : c.kind === 'rom'
            ? drawRom(node, c)
            : c.kind === 'pla'
              ? drawPla(node, c)
              : drawFf(node, c);
    // Constant inputs: a short stub with the value.
    for (const p of node.ins) {
      if (!isConst(p.signal) || node.selects?.some((sp) => sp.laneDy === p.dy)) continue;
      const y = node.y + p.dy;
      inner +=
        line(node.x - 8, y, node.x, y) +
        text(node.x - 10, y + 4, p.signal, { size: 11, anchor: 'end' });
    }
  }
  return `<g data-id="${esc(id)}">${inner}</g>`;
}

export interface RenderOptions {
  /** Accessible description (aria-label). */
  label?: string;
  /** Optional simulated signal values (0/1) per wire net name. */
  signals?: Record<string, 0 | 1>;
}

/** SVG markup of a netlist (UAC-FIG-1/2). Throws an Error (Italian) on invalid netlists. */
export function renderNetlistSvg(n: Netlist, opts: RenderOptions = {}): string {
  const L = layoutNetlist(n);
  const sig = opts.signals;
  const wires = L.segments
    .map((s) => {
      const v = sig?.[s.net];
      if (v === undefined) return line(s.x1, s.y1, s.x2, s.y2);
      return `<line class="wire-${v}" x1="${r1(s.x1)}" y1="${r1(s.y1)}" x2="${r1(s.x2)}" y2="${r1(s.y2)}"/>`;
    })
    .join('');
  const badges = sig
    ? L.boxes
        .filter((b) => b.kind === 'input' || b.kind === 'output' || b.kind === 'state')
        .map((b) => {
          const name = b.id.replace(/^(?:in|out|st):/, '');
          const v = sig[name];
          if (v === undefined) return '';
          const bx = b.kind === 'output' ? b.x + b.w + 18 : b.x - 16;
          return `<text x="${r1(bx)}" y="${r1(b.y + 11)}" font-size="10" font-weight="700" class="wire-val-${v}" stroke="none" text-anchor="middle">${v}</text>`;
        })
        .join('')
    : '';
  const dots = L.dots
    .map(
      (d) => `<circle cx="${r1(d.x)}" cy="${r1(d.y)}" r="2.6" fill="currentColor" stroke="none"/>`,
    )
    .join('');
  const label = esc(opts.label ?? 'Schema del circuito');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="figure-svg" viewBox="0 0 ${L.width} ${L.height}" width="${L.width}" height="${L.height}" role="img" aria-label="${label}" font-family="${FONT}">` +
    `<g fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square">` +
    `<g class="wires">${wires}</g>${dots}${L.shapes.join('')}${badges}</g></svg>`
  );
}
