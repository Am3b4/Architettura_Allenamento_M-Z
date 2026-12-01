// Figures drawn by the site (UAC-FIG-1): data → SVG string.

import type { Figure } from '../engine/types';
import { renderFsmSvg } from './fsm';
import { renderNetlistSvg } from './netlist';

export { renderFsmSvg } from './fsm';
export { layoutNetlist, renderNetlistSvg } from './netlist';
export { renderWaveformSvg } from './waveform';

/** SVG markup of a figure; on invalid data returns a short Italian error message in SVG. */
export function renderFigure(f: Figure, opts?: { signals?: Record<string, 0 | 1> }): string {
  try {
    return f.kind === 'netlist'
      ? renderNetlistSvg(f.netlist, {
          ...(f.caption ? { label: f.caption } : {}),
          ...(opts?.signals ? { signals: opts.signals } : {}),
        })
      : renderFsmSvg(f.fsm, f.caption ? { label: f.caption } : {});
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="30" role="img" aria-label="Figura non disponibile"><text x="4" y="20" font-size="12" fill="currentColor">Figura non disponibile: ${msg.replace(/[<>&"]/g, '')}</text></svg>`;
  }
}
