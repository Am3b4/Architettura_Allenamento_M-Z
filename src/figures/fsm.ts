// SVG renderer for automata (state diagrams). Pure TypeScript, returns an SVG string.
// States on a circle; transitions grouped by (from, to) with labels "input/output" (Mealy)
// or "input" (Moore, output written inside the state); self-loops point outwards.

import type { Fsm } from '../engine/types';

const R_STATE = 24;
const FONT = 'system-ui, sans-serif';

const esc = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
const r1 = (v: number): string => String(Math.round(v * 10) / 10);
const textWidth = (s: string, size: number): number => Math.ceil(s.length * size * 0.6) + 4;
const hashId = (s: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
};

export interface FsmLayoutEdge {
  from: string;
  to: string;
  label: string;
}

/** Transitions grouped by (from, to), in state/input order. */
export function fsmEdges(fsm: Fsm): FsmLayoutEdge[] {
  const map = new Map<string, FsmLayoutEdge & { parts: string[] }>();
  for (const s of fsm.states) {
    for (const i of fsm.inputs) {
      const t = fsm.next[s]?.[i];
      if (t === undefined) continue;
      const key = `${s}\u0000${t}`;
      const part = fsm.kind === 'mealy' ? `${i}/${fsm.output[s]?.[i] ?? ''}` : i;
      const e = map.get(key) ?? { from: s, to: t, label: '', parts: [] };
      e.parts.push(part);
      map.set(key, e);
    }
  }
  return [...map.values()].map((e) => ({ from: e.from, to: e.to, label: e.parts.join(', ') }));
}

export function renderFsmSvg(
  fsm: Fsm,
  opts: {
    label?: string;
    activeState?: string;
    activeEdge?: { from: string; to: string };
  } = {},
): string {
  const n = fsm.states.length;
  const edges = fsmEdges(fsm);
  const pairSet = new Set(edges.map((e) => `${e.from}\u0000${e.to}`));
  const longest = Math.max(10, ...edges.map((e) => textWidth(e.label, 11)));
  const radius = n <= 1 ? 0 : Math.max(105, (n * (2 * R_STATE + 70)) / (2 * Math.PI));
  const pad = R_STATE + 46 + longest / 2;
  const cx = radius + pad;
  const cy = radius + pad;
  const pos = new Map<string, { x: number; y: number; a: number }>();
  fsm.states.forEach((s, k) => {
    // First state at the top, clockwise.
    const a = -Math.PI / 2 + (2 * Math.PI * k) / Math.max(n, 1);
    pos.set(s, { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a), a });
  });

  const markerId = `fsm-arrow-${hashId(JSON.stringify(fsm))}`;
  const parts: string[] = [];
  const labels: string[] = [];
  // Bounding box of everything drawn (the viewBox is cut around it).
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const grow = (x: number, y: number, rx = 0, ry = rx): void => {
    box.x0 = Math.min(box.x0, x - rx);
    box.y0 = Math.min(box.y0, y - ry);
    box.x1 = Math.max(box.x1, x + rx);
    box.y1 = Math.max(box.y1, y + ry);
  };
  for (const p of pos.values()) grow(p.x, p.y, R_STATE + 2);
  const label = (x: number, y: number, s: string): void => {
    const w = textWidth(s, 11);
    grow(x, y, w / 2, 9);
    labels.push(
      `<rect x="${r1(x - w / 2)}" y="${r1(y - 8)}" width="${r1(w)}" height="15" rx="3" fill="var(--figure-bg, #fff)" stroke="none" opacity="0.9"/>` +
        `<text x="${r1(x)}" y="${r1(y + 4)}" font-size="11" text-anchor="middle" fill="currentColor" stroke="none">${esc(s)}</text>`,
    );
  };

  for (const e of edges) {
    const a = pos.get(e.from)!;
    const b = pos.get(e.to)!;
    const isEdgeActive = opts.activeEdge?.from === e.from && opts.activeEdge?.to === e.to;
    const edgeAttr = isEdgeActive
      ? ' class="fsm-active-edge" stroke="var(--accent, #1f5fa8)" stroke-width="2.4"'
      : '';
    if (e.from === e.to) {
      // Self-loop outside the circle of states.
      const out = n <= 1 ? -Math.PI / 2 : a.a;
      const p1 = {
        x: a.x + R_STATE * Math.cos(out - 0.45),
        y: a.y + R_STATE * Math.sin(out - 0.45),
      };
      const p2 = {
        x: a.x + R_STATE * Math.cos(out + 0.45),
        y: a.y + R_STATE * Math.sin(out + 0.45),
      };
      const far = R_STATE + 42;
      const c1 = { x: a.x + far * Math.cos(out - 0.6), y: a.y + far * Math.sin(out - 0.6) };
      const c2 = { x: a.x + far * Math.cos(out + 0.6), y: a.y + far * Math.sin(out + 0.6) };
      grow(c1.x, c1.y, 2);
      grow(c2.x, c2.y, 2);
      parts.push(
        `<path d="M${r1(p1.x)} ${r1(p1.y)} C${r1(c1.x)} ${r1(c1.y)} ${r1(c2.x)} ${r1(c2.y)} ${r1(p2.x)} ${r1(p2.y)}"${edgeAttr} marker-end="url(#${markerId})"/>`,
      );
      const lx = a.x + (R_STATE + 44) * Math.cos(out);
      const ly = a.y + (R_STATE + 44) * Math.sin(out);
      label(
        lx + Math.cos(out) * (textWidth(e.label, 11) / 2) * Math.abs(Math.cos(out)),
        ly + 6 * Math.sin(out),
        e.label,
      );
      continue;
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const ux = dx / d;
    const uy = dy / d;
    const hasReverse = pairSet.has(`${e.to}\u0000${e.from}`);
    // Bend to the right of direction of travel; asymmetrical offset reduces central crossings for 4+ states.
    const bend = hasReverse ? 26 : n >= 4 ? 14 : 20;
    const nx = -uy;
    const ny = ux;
    const mx = (a.x + b.x) / 2 + nx * bend * 2;
    const my = (a.y + b.y) / 2 + ny * bend * 2;
    const start = towards(a, { x: mx, y: my }, R_STATE);
    const end = towards(b, { x: mx, y: my }, R_STATE + 2);
    parts.push(
      `<path d="M${r1(start.x)} ${r1(start.y)} Q${r1(mx)} ${r1(my)} ${r1(end.x)} ${r1(end.y)}"${edgeAttr} marker-end="url(#${markerId})"/>`,
    );
    const t = hasReverse ? 0.5 : n >= 4 ? 0.42 : 0.5;
    const mt = 1 - t;
    const qx = mt * mt * start.x + 2 * mt * t * mx + t * t * end.x;
    const qy = mt * mt * start.y + 2 * mt * t * my + t * t * end.y;
    const off = hasReverse ? 7 : 0;
    label(qx + nx * off, qy + ny * off, e.label);
  }

  const states: string[] = [];
  for (const s of fsm.states) {
    const p = pos.get(s)!;
    const active = opts.activeState === s;
    const circleAttr = active
      ? ' class="fsm-active-state" stroke="var(--accent, #1f5fa8)" stroke-width="2.6"'
      : '';
    states.push(
      `<g data-state="${esc(s)}"><circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${R_STATE}" fill="var(--figure-bg, #fff)"${circleAttr}/>`,
    );
    if (fsm.kind === 'moore') {
      states.push(
        `<text x="${r1(p.x)}" y="${r1(p.y - 2)}" font-size="12" text-anchor="middle" fill="currentColor" stroke="none">${esc(s)}</text>` +
          `<line x1="${r1(p.x - 16)}" y1="${r1(p.y + 3)}" x2="${r1(p.x + 16)}" y2="${r1(p.y + 3)}" stroke-width="0.8"/>` +
          `<text x="${r1(p.x)}" y="${r1(p.y + 15)}" font-size="11" text-anchor="middle" fill="currentColor" stroke="none">${esc(fsm.output[s] ?? '')}</text>`,
      );
    } else {
      states.push(
        `<text x="${r1(p.x)}" y="${r1(p.y + 4)}" font-size="12" text-anchor="middle" fill="currentColor" stroke="none">${esc(s)}</text>`,
      );
    }
    if (fsm.initial === s) {
      // Entry arrow from outside, slightly rotated from the self-loop direction.
      const a = (n <= 1 ? -Math.PI / 2 : p.a) + Math.PI / 2.2;
      const from = { x: p.x + (R_STATE + 26) * Math.cos(a), y: p.y + (R_STATE + 26) * Math.sin(a) };
      grow(from.x, from.y, 3);
      const to = { x: p.x + (R_STATE + 2) * Math.cos(a), y: p.y + (R_STATE + 2) * Math.sin(a) };
      states.push(
        `<path d="M${r1(from.x)} ${r1(from.y)} L${r1(to.x)} ${r1(to.y)}" marker-end="url(#${markerId})" stroke-width="1.6"/>`,
      );
    }
    states.push('</g>');
  }

  const M = 8;
  const vx = box.x0 - M;
  const vy = box.y0 - M;
  const vw = box.x1 - box.x0 + 2 * M;
  const vh = box.y1 - box.y0 + 2 * M;
  const aria = esc(opts.label ?? `Automa di ${fsm.kind === 'mealy' ? 'Mealy' : 'Moore'}`);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="figure-svg" viewBox="${r1(vx)} ${r1(vy)} ${r1(vw)} ${r1(vh)}" width="${Math.ceil(vw)}" height="${Math.ceil(vh)}" role="img" aria-label="${aria}" font-family="${FONT}">` +
    `<defs><marker id="${markerId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="currentColor" stroke="none"/></marker></defs>` +
    `<g fill="none" stroke="currentColor" stroke-width="1.3">${parts.join('')}${states.join('')}${labels.join('')}</g></svg>`
  );
}

function towards(
  c: { x: number; y: number },
  target: { x: number; y: number },
  r: number,
): { x: number; y: number } {
  const dx = target.x - c.x;
  const dy = target.y - c.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: c.x + (dx / d) * r, y: c.y + (dy / d) * r };
}
