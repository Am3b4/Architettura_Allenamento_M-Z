import { describe, expect, it } from 'vitest';
import {
  asciiCode,
  asciiWithParity,
  checkParityMatrix,
  correctableErrors,
  detectableErrors,
  hammingCheckBitCount,
  hammingChecks,
  hammingCorrect,
  hammingCoverage,
  hammingDistance,
  hammingEncode,
  hammingEncodeDetail,
  hammingSyndrome,
  hasParity,
  minDistance,
  parityMatrix,
  typicalHammingFromRight,
  withParity,
} from '../../src/engine/codes';
import md from './cod.md?raw';

const has = (s: string) => expect(md, s).toContain(s);
const flipAt = (w: string, i: number) =>
  w.slice(0, i) + (w[i] === '1' ? '0' : '1') + w.slice(i + 1);

describe('cod (valori verificati col motore)', () => {
  it('ogni espressione b: (se presente) si legge col parser', async () => {
    const { parseBool } = await import('../../src/engine/bool');
    for (const m of md.matchAll(/`b:([^`]+)`/g)) expect(parseBool(m[1]!).ok, m[1]).toBe(true);
  });

  it('BCD e 2-su-5 (calcolo con toString, il motore non li tratta)', () => {
    const bcd = [...'359'].map((d) => Number(d).toString(2).padStart(4, '0')).join(' ');
    expect(bcd).toBe('0011 0101 1001');
    has('`359` diventa `0011 0101 1001`');
  });

  it('ASCII con parità in coda', () => {
    expect(asciiCode('K')).toBe('1001011');
    expect(asciiWithParity('K')).toBe('10010110');
    expect(asciiWithParity('K', 'odd')).toBe('10010111');
    expect(asciiCode('7')).toBe('0110111');
    expect(asciiWithParity('7')).toBe('01101111');
    for (const s of ['1001011', '10010110', '10010111', '0110111', '01101111']) has(`\`${s}\``);
  });

  it('parità semplice', () => {
    expect(withParity('1011001')).toBe('10110010');
    expect(withParity('1011001', 'odd')).toBe('10110011');
    expect(hasParity('10110011')).toBe(false);
    expect(hasParity('10100011')).toBe(true);
    for (const s of ['10110010', '10110011', '10100011']) has(`\`${s}\``);
  });

  it('parità su matrice 3x4 e localizzazione', () => {
    const m = parityMatrix('101100011010', 3, 4);
    expect(m.matrix).toEqual(['1011', '0001', '1010']);
    expect(m.rowBits).toBe('110');
    expect(m.colBits).toBe('0000');
    expect(m.word).toBe('1011000110101100000');
    for (const s of ['1011', '0001', '1010', '110', '0000', m.word]) has(`\`${s}\``);
    const bad = flipAt(m.word, 5);
    expect(bad).toBe('1011010110101100000');
    has(`\`${bad}\``);
    const c = checkParityMatrix(bad, 3, 4);
    expect(c).toMatchObject({ kind: 'message', badRows: [1], badCols: [1], errorIndex: 5 });
    expect(c.corrected).toBe(m.word);
    has('riga 2 colonna 2, cioè il sesto bit');
  });

  it('Hamming: numero di controlli e coperture', () => {
    expect(hammingCheckBitCount(4)).toBe(3);
    expect(hammingCheckBitCount(8)).toBe(4);
    expect(hammingCoverage(1, 7)).toEqual([1, 3, 5, 7]);
    expect(hammingCoverage(2, 7)).toEqual([2, 3, 6, 7]);
    expect(hammingCoverage(4, 7)).toEqual([4, 5, 6, 7]);
    has('`c1` (posizione 1) copre 1, 3, 5, 7');
    has('`c2` (posizione 2) copre 2, 3, 6, 7');
    has('`c4` (posizione 4) copre 4, 5, 6, 7');
  });

  it('Hamming: codifica di 0011 e di 10010110', () => {
    const d = hammingEncodeDetail('0011');
    expect(d.template).toBe('XX0X011');
    expect(d.checks.map((c) => [c.parityPosition, c.bits, c.value])).toEqual([
      [1, 'X001', '1'],
      [2, 'X011', '0'],
      [4, 'X011', '0'],
    ]);
    expect(d.word).toBe('1000011');
    for (const s of ['XX0X011', '1000011']) has(`\`${s}\``);
    has('`c1` su 3, 5, 7 = `0 0 1`');
    has('`c2` su 3, 6, 7 = `0 1 1`');
    has('`c4` su 5, 6, 7 = `0 1 1`');
    expect(hammingEncode('10010110')).toBe('101100100110');
    has('`101100100110`');
  });

  it('Hamming: correzione di 0110101', () => {
    const w = hammingEncode('0101');
    expect(w).toBe('0100101');
    const rx = flipAt(w, 2);
    expect(rx).toBe('0110101');
    expect(hammingChecks(rx).map((c) => [c.parityPosition, c.bits, c.ok])).toEqual([
      [1, '0111', false],
      [2, '1101', false],
      [4, '0101', true],
    ]);
    expect(hammingSyndrome(rx)).toBe(3);
    expect(hammingCorrect(rx)).toMatchObject({
      errorPosition: 3,
      corrected: '0100101',
      data: '0101',
    });
    for (const s of ['0101', '0100101', '0110101']) has(`\`${s}\``);
    has('Sindrome `1 + 2 = 3`');
    has('(posizioni 1, 3, 5, 7: `0 1 1 1`)');
    has('(posizioni 2, 3, 6, 7: `1 1 0 1`)');
    has('(posizioni 4, 5, 6, 7: `0 1 0 1`)');
  });

  it('errori tipici: sindrome invertita e numerazione da destra', () => {
    // c4 c2 c1 = 011 (3); letto al contrario c1 c2 c4 = 110 (6)
    const failing = hammingChecks('0110101').map((c) => (c.ok ? '0' : '1'));
    expect(failing.join('')).toBe('110');
    expect(parseInt(failing.reverse().join(''), 2)).toBe(3);
    expect(parseInt(failing.reverse().join(''), 2)).toBe(6);
    has('la posizione 6 invece della 3');
    expect(typicalHammingFromRight('0011')).toBe('1100001');
    has('darebbe `1100001` invece di `1000011`');
  });

  it('distanza minima e capacità', () => {
    const code = ['00101', '01110', '10011'];
    const dists: number[] = [];
    for (let i = 0; i < code.length; i++)
      for (let j = i + 1; j < code.length; j++) dists.push(hammingDistance(code[i]!, code[j]!));
    expect(dists).toEqual([3, 3, 4]);
    expect(minDistance(code)).toBe(3);
    expect(detectableErrors(3)).toBe(2);
    expect(correctableErrors(3)).toBe(1);
    has('`{00101, 01110, 10011}`');
    has('sono 3, 3, 4');
    has('`d = 3`: rileva 2 errori e ne corregge 1');
    expect(hammingDistance('00101', '01110')).toBe(3);
  });
});
