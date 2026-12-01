// A figure drawn by the site (UAC-FIG-1): SVG in a scrollable frame with zoom buttons,
// readable on desktop and enlargeable on mobile.

import { useMemo, useState } from 'preact/hooks';
import type { Figure } from '../../engine/types';
import { renderFigure } from '../../figures';

const STEPS = [1, 1.35, 1.75, 2.25, 3];
export const FIT = 1.35;

export function FigureView(props: { figure: Figure }) {
  const { figure } = props;
  const svg = useMemo(() => renderFigure(figure), [figure]);
  const natural = useMemo(() => Number(/width="(\d+)"/.exec(svg)?.[1] ?? 0), [svg]);
  // null = fit to the available width.
  const [zoom, setZoom] = useState<number | null>(null);
  const idx = zoom === null ? -1 : STEPS.indexOf(zoom);
  // "Adatta": a bit larger than the natural size, never wider than the frame.
  const style =
    zoom === null
      ? { width: `${Math.round(natural * FIT)}px`, maxWidth: '100%' }
      : { width: `${Math.round(natural * zoom)}px` };
  return (
    <figure class="figure">
      <div class={`figure-frame${zoom === null ? ' fit' : ''}`}>
        <div class="figure-inner" style={style} dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
      <figcaption>
        {figure.caption && <span>{figure.caption}</span>}
        <span class="figure-zoom" role="group" aria-label="Ingrandimento della figura">
          <button
            type="button"
            class="btn small"
            aria-label="Riduci"
            disabled={idx === 0}
            onClick={() => setZoom(STEPS[Math.max(0, idx < 0 ? 0 : idx - 1)]!)}
          >
            −
          </button>
          <button
            type="button"
            class="btn small"
            aria-pressed={zoom === null}
            onClick={() => setZoom(null)}
          >
            Adatta
          </button>
          <button
            type="button"
            class="btn small"
            aria-label="Ingrandisci"
            disabled={idx === STEPS.length - 1}
            onClick={() => setZoom(STEPS[idx < 0 ? 2 : Math.min(STEPS.length - 1, idx + 1)]!)}
          >
            +
          </button>
        </span>
      </figcaption>
    </figure>
  );
}
