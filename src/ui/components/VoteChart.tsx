// Andamento dei voti delle simulazioni (UAC-STA-2): una sola serie, scala fissa 0–30 con la
// soglia di sufficienza (18). Tooltip per punto; i valori sono anche in tabella accanto.

import { useState } from 'preact/hooks';
import { fmtPts } from './rubric';

export interface VotePoint {
  id: string;
  date: string;
  vote: number;
  dsa: boolean;
}

const W = 600;
const H = 200;
const PAD = { l: 32, r: 16, t: 12, b: 28 };

export function VoteChart(props: { points: VotePoint[] }) {
  const { points } = props;
  const [hover, setHover] = useState<number | null>(null);
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (points.length === 1 ? iw / 2 : (i * iw) / (points.length - 1));
  const y = (v: number) => PAD.t + ih - (v / 30) * ih;
  const day = (d: string) => new Date(d).toLocaleDateString('it-IT');
  const h = hover === null ? null : points[hover];
  return (
    <figure class="vote-chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Voti delle ${points.length} simulazioni corrette, dalla più vecchia alla più recente`}
        onMouseLeave={() => setHover(null)}
      >
        {[0, 18, 30].map((v) => (
          <g key={v}>
            <line
              x1={PAD.l}
              x2={W - PAD.r}
              y1={y(v)}
              y2={y(v)}
              class={v === 18 ? 'grid pass' : 'grid'}
            />
            <text x={PAD.l - 6} y={y(v) + 4} class="tick" text-anchor="end">
              {v}
            </text>
          </g>
        ))}
        {points.length > 1 && (
          <polyline
            class="series"
            points={points.map((p, i) => `${x(i)},${y(p.vote)}`).join(' ')}
          />
        )}
        {points.map((p, i) => (
          <g key={p.id}>
            <circle cx={x(i)} cy={y(p.vote)} r={i === hover ? 6 : 4} class="dot" />
            {/* Hit target larger than the mark. */}
            <rect
              x={x(i) - 12}
              y={PAD.t}
              width={24}
              height={ih}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          </g>
        ))}
        {points.length > 0 && (
          <>
            <text
              x={x(0)}
              y={H - 8}
              class="tick"
              text-anchor={points.length > 1 ? 'start' : 'middle'}
            >
              {day(points[0]!.date)}
            </text>
            {points.length > 1 && (
              <text x={x(points.length - 1)} y={H - 8} class="tick" text-anchor="end">
                {day(points[points.length - 1]!.date)}
              </text>
            )}
          </>
        )}
        {h && hover !== null && (
          <g
            class="tooltip"
            transform={`translate(${Math.min(x(hover), W - 130)},${Math.max(y(h.vote) - 44, 0)})`}
          >
            <rect width={124} height={36} rx={4} />
            <text x={8} y={15}>
              {day(h.date)}
              {h.dsa ? ' (DSA)' : ''}
            </text>
            <text x={8} y={30} class="strong">
              {fmtPts(h.vote)}/30
            </text>
          </g>
        )}
      </svg>
      <figcaption class="muted">Linea tratteggiata: sufficienza (18/30).</figcaption>
    </figure>
  );
}
