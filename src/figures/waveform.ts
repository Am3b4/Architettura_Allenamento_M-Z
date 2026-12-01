// SVG renderer for digital timing waveforms (pure TypeScript, zero DOM/Preact).

export interface WaveformSignal {
  name: string;
  values: (0 | 1 | 'X')[];
  highlight?: number[];
  note?: string;
}

export interface WaveformSpec {
  cycles: number;
  edge: 'rising' | 'falling';
  signals: WaveformSignal[];
  transients?: { cycle: number; label: string }[];
  caption?: string;
}

const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const UI_FONT = 'system-ui, sans-serif';

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderWaveformSvg(spec: WaveformSpec): string {
  const cycles = Math.max(1, Math.min(24, Math.trunc(spec.cycles)));
  const leftPad = 88;
  const rightPad = 24;
  const topPad = spec.transients?.length ? 28 : 16;
  const stepW = 54;
  const rowH = 38;
  const sigH = 20;
  const rows = 1 + spec.signals.length; // row 0 = CLK
  const width = leftPad + cycles * stepW + rightPad;
  const height = topPad + rows * rowH + 18;
  const bodyBottom = topPad + rows * rowH - 8;

  const out: string[] = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" class="figure-svg waveform-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(spec.caption ?? 'Diagramma temporale')}" font-family="${FONT}">`,
  );

  // Griglia dei fronti attivi di clock e numeri ciclo
  for (let c = 0; c <= cycles; c++) {
    const x = leftPad + c * stepW;
    if (c < cycles) {
      out.push(
        `<text x="${x + stepW / 2}" y="12" font-family="${UI_FONT}" font-size="10" fill="currentColor" opacity="0.65" text-anchor="middle">t${c}</text>`,
      );
    }
    const isEdge = c > 0 && c <= cycles;
    out.push(
      `<line x1="${x}" y1="${topPad}" x2="${x}" y2="${bodyBottom}" stroke="currentColor" stroke-opacity="${isEdge ? 0.22 : 0.1}" stroke-dasharray="${isEdge ? '3 3' : 'none'}"/>`,
    );
  }

  // Eventuali stati transitori (glitch reset asincrono)
  for (const tr of spec.transients ?? []) {
    if (tr.cycle < 0 || tr.cycle >= cycles) continue;
    const x = leftPad + tr.cycle * stepW + 6;
    out.push(
      `<rect x="${x}" y="${topPad}" width="16" height="${bodyBottom - topPad}" fill="var(--warn, #d97706)" fill-opacity="0.18"/>`,
      `<text x="${x + 8}" y="${topPad + 10}" font-family="${FONT}" font-size="9" font-weight="700" fill="var(--warn, #b45309)" text-anchor="middle">${esc(tr.label)}</text>`,
    );
  }

  // Riga 0: CLK
  {
    const yTop = topPad + 6;
    const yBot = yTop + sigH;
    const half = stepW / 2;
    out.push(
      `<text x="${leftPad - 10}" y="${yTop + sigH * 0.72}" font-size="12" font-weight="700" fill="currentColor" text-anchor="end">CLK</text>`,
    );
    const pts: string[] = [];
    const rise = spec.edge === 'rising';
    for (let c = 0; c < cycles; c++) {
      const x0 = leftPad + c * stepW;
      const xm = x0 + half;
      const x1 = x0 + stepW;
      const yFirst = rise ? yBot : yTop;
      const ySecond = rise ? yTop : yBot;
      if (c === 0) pts.push(`M${x0} ${yFirst}`);
      else pts.push(`L${x0} ${yFirst}`);
      pts.push(`H${xm} V${ySecond} H${x1}`);
      // Freccia sul fronte attivo (transizione tra ciclo c-1 e c, oppure a xm per falling/rising)
      if (c > 0) {
        const ax = x0;
        const ay = (yTop + yBot) / 2;
        const dir = rise ? -4 : 4;
        out.push(
          `<path d="M${ax - 3.5} ${ay - dir} L${ax} ${ay + dir} L${ax + 3.5} ${ay - dir}" fill="none" stroke="var(--accent, #1f5fa8)" stroke-width="1.6"/>`,
        );
      }
    }
    out.push(`<path d="${pts.join(' ')}" fill="none" stroke="currentColor" stroke-width="1.6"/>`);
  }

  // Righe segnali
  spec.signals.forEach((sig, idx) => {
    const yTop = topPad + (idx + 1) * rowH + 6;
    const yBot = yTop + sigH;
    const yMid = (yTop + yBot) / 2;
    out.push(
      `<text x="${leftPad - 10}" y="${yTop + sigH * 0.72}" font-size="12" font-weight="600" fill="currentColor" text-anchor="end">${esc(sig.name)}</text>`,
    );
    const pts: string[] = [];
    let prev: 0 | 1 | 'X' | null = null;
    for (let c = 0; c < cycles; c++) {
      const v = sig.values[c] ?? 'X';
      const x0 = leftPad + c * stepW;
      const x1 = x0 + stepW;
      if (sig.highlight?.includes(c)) {
        out.push(
          `<rect x="${x0 + 1}" y="${yTop - 2}" width="${stepW - 2}" height="${sigH + 4}" fill="var(--accent, #1f5fa8)" fill-opacity="0.1"/>`,
        );
      }
      if (v === 'X') {
        if (pts.length) {
          out.push(
            `<path d="${pts.join(' ')}" fill="none" stroke="var(--accent, #1f5fa8)" stroke-width="1.8"/>`,
          );
          pts.length = 0;
        }
        out.push(
          `<rect x="${x0}" y="${yTop}" width="${stepW}" height="${sigH}" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-dasharray="2 2"/>`,
          `<text x="${x0 + stepW / 2}" y="${yMid + 4}" font-size="11" fill="currentColor" text-anchor="middle">X</text>`,
        );
      } else {
        const y = v === 1 ? yTop : yBot;
        if (prev === null || prev === 'X') pts.push(`M${x0} ${y}`);
        else if (prev !== v) pts.push(`V${y}`);
        pts.push(`H${x1}`);
        out.push(
          `<text x="${x0 + stepW / 2}" y="${yMid + 4}" font-size="10" fill="currentColor" opacity="0.72" text-anchor="middle">${v}</text>`,
        );
      }
      prev = v;
    }
    if (pts.length) {
      out.push(
        `<path d="${pts.join(' ')}" fill="none" stroke="var(--accent, #1f5fa8)" stroke-width="1.8"/>`,
      );
    }
  });

  out.push('</svg>');
  return out.join('');
}
