import { describe, expect, it } from 'vitest';
import { renderWaveformSvg } from './waveform';

describe('renderWaveformSvg', () => {
  it('genera un SVG valido per segnali 0/1/X e fronti rising', () => {
    const svg = renderWaveformSvg({
      cycles: 4,
      edge: 'rising',
      caption: 'Flip-Flop D',
      signals: [
        { name: 'D', values: [0, 1, 1, 0] },
        { name: 'Q', values: [0, 0, 1, 1], highlight: [2] },
      ],
    });
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('CLK');
    expect(svg).toContain('Flip-Flop D');
    expect(svg).not.toContain('NaN');
    expect(svg).not.toContain('undefined');
  });

  it('supporta fronti falling e marker di stato transitorio', () => {
    const svg = renderWaveformSvg({
      cycles: 3,
      edge: 'falling',
      transients: [{ cycle: 2, label: '101*' }],
      signals: [
        { name: 'y1', values: [0, 1, 'X'] },
        { name: 'y0', values: [1, 0, 0] },
      ],
    });
    expect(svg).toContain('101*');
    expect(svg).toContain('>X<');
  });
});
