// Pure Karnaugh map geometry (2-4 variables, Gray code layout). Zero UI/DOM dependencies.

export interface KmapRect {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
  wrapTop: boolean;
  wrapBottom: boolean;
  wrapLeft: boolean;
  wrapRight: boolean;
}

export interface KmapLayout {
  nVars: 2 | 3 | 4;
  rowVars: string[];
  colVars: string[];
  rowCodes: string[];
  colCodes: string[];
  rowValues: number[];
  colValues: number[];
}

const GRAY1 = ['0', '1'];
const GRAY2 = ['00', '01', '11', '10'];
const VAL1 = [0, 1];
const VAL2 = [0, 1, 3, 2];

export function kmapLayout(vars: string[]): KmapLayout {
  const n = vars.length;
  if (n === 2) {
    return {
      nVars: 2,
      rowVars: [vars[0]!],
      colVars: [vars[1]!],
      rowCodes: GRAY1,
      colCodes: GRAY1,
      rowValues: VAL1,
      colValues: VAL1,
    };
  }
  if (n === 3) {
    return {
      nVars: 3,
      rowVars: [vars[0]!],
      colVars: [vars[1]!, vars[2]!],
      rowCodes: GRAY1,
      colCodes: GRAY2,
      rowValues: VAL1,
      colValues: VAL2,
    };
  }
  if (n === 4) {
    return {
      nVars: 4,
      rowVars: [vars[0]!, vars[1]!],
      colVars: [vars[2]!, vars[3]!],
      rowCodes: GRAY2,
      colCodes: GRAY2,
      rowValues: VAL2,
      colValues: VAL2,
    };
  }
  throw new RangeError(`K-map supporta 2–4 variabili (ricevute ${n}).`);
}

export function kmapCellIndex(nVars: 2 | 3 | 4, row: number, col: number): number {
  const rowVals = nVars === 4 ? VAL2 : VAL1;
  const colVals = nVars === 2 ? VAL1 : VAL2;
  const colBits = nVars === 2 ? 1 : 2;
  return (rowVals[row]! << colBits) | colVals[col]!;
}

interface AxisSlice {
  start: number;
  end: number;
  wrapStart: boolean;
  wrapEnd: boolean;
}

function axisSlices(pat: string): AxisSlice[] {
  if (pat.length === 1) {
    if (pat === '0') return [{ start: 0, end: 0, wrapStart: false, wrapEnd: false }];
    if (pat === '1') return [{ start: 1, end: 1, wrapStart: false, wrapEnd: false }];
    return [{ start: 0, end: 1, wrapStart: false, wrapEnd: false }];
  }
  switch (pat) {
    case '00':
      return [{ start: 0, end: 0, wrapStart: false, wrapEnd: false }];
    case '01':
      return [{ start: 1, end: 1, wrapStart: false, wrapEnd: false }];
    case '11':
      return [{ start: 2, end: 2, wrapStart: false, wrapEnd: false }];
    case '10':
      return [{ start: 3, end: 3, wrapStart: false, wrapEnd: false }];
    case '0-':
      return [{ start: 0, end: 1, wrapStart: false, wrapEnd: false }];
    case '-1':
      return [{ start: 1, end: 2, wrapStart: false, wrapEnd: false }];
    case '1-':
      return [{ start: 2, end: 3, wrapStart: false, wrapEnd: false }];
    case '-0':
      return [
        { start: 0, end: 0, wrapStart: true, wrapEnd: false },
        { start: 3, end: 3, wrapStart: false, wrapEnd: true },
      ];
    default:
      return [{ start: 0, end: 3, wrapStart: false, wrapEnd: false }];
  }
}

/** Decomposes a 2..4-variable cube pattern ('0'|'1'|'-') into contiguous K-map rectangles. */
export function patternToRects(pattern: string): KmapRect[] {
  const n = pattern.length;
  if (n < 2 || n > 4) throw new RangeError(`Pattern K-map richiede 2–4 variabili.`);
  const rowBits = n === 4 ? 2 : 1;
  const rSlices = axisSlices(pattern.slice(0, rowBits));
  const cSlices = axisSlices(pattern.slice(rowBits));
  const out: KmapRect[] = [];
  for (const r of rSlices) {
    for (const c of cSlices) {
      out.push({
        r0: r.start,
        r1: r.end,
        c0: c.start,
        c1: c.end,
        wrapTop: r.wrapStart,
        wrapBottom: r.wrapEnd,
        wrapLeft: c.wrapStart,
        wrapRight: c.wrapEnd,
      });
    }
  }
  return out;
}
