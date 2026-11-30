import { describe, expect, it } from 'vitest';
import {
  compareHalfFields,
  describeFields,
  detectHalfDecoding,
  detectHalfEncoding,
  detectHalfOperation,
  detectTwosInterpretation,
  detectTwosOperation,
  detectTwosOverflow,
  detectTwosRepresentation,
} from './detect-numbers';
import { encodeHalfWith } from './ieee754';

const ids = (d: { errors: { itemId: string }[] }) => d.errors.map((e) => e.itemId).sort();

describe('IEEE half encoding detector (UAC-COR-5)', () => {
  it('accepts the right answer', () => {
    expect(detectHalfEncoding(-18.76, { bits: 0xccb1, hex: 0xccb1 })).toMatchObject({
      correct: true,
    });
  });
  it('recognises truncation (UAC-ENG-5)', () => {
    const d = detectHalfEncoding(-18.76, { hex: 0xccb0 });
    expect(d.wrong).toBe(false);
    expect(ids(d)).toEqual(['e5.enc.round']);
    expect(d.notes[0]).toBe('Segno corretto, esponente corretto, mantissa errata dal bit 10.');
  });
  it('recognises bias 16 and the hidden bit in the mantissa', () => {
    const bias16 = encodeHalfWith(31, { bias: 16 }).bits;
    expect(ids(detectHalfEncoding(31, { bits: bias16 }))).toEqual(['e5.enc.bias']);
    const hidden = encodeHalfWith(31, { hiddenBitInMantissa: true }).bits;
    expect(ids(detectHalfEncoding(31, { bits: hidden }))).toEqual(['e5.enc.hidden']);
  });
  it('recognises a wrong sign', () => {
    expect(ids(detectHalfEncoding(-304, { hex: 0x5cc0 }))).toEqual(['e5.enc.sign']);
  });
  it('hex inconsistent with correct fields costs only the hex item', () => {
    const d = detectHalfEncoding(31, { bits: 0x4fc0, hex: 0x4fc1 });
    expect(d).toMatchObject({ correct: false, wrong: false });
    expect(ids(d)).toEqual(['e5.enc.hex']);
  });
  it('unexplained mantissa error is a fraction conversion error; others are wrong', () => {
    expect(ids(detectHalfEncoding(31, { bits: 0x4fa0 }))).toEqual(['e5.enc.fraction']);
    expect(detectHalfEncoding(31, { bits: 0x1234 }).wrong).toBe(true);
  });
  it('describes fields', () => {
    expect(describeFields(compareHalfFields(0x4fc0, 0xcfc0))).toBe(
      'Segno errato, esponente corretto, mantissa corretta.',
    );
  });
});

describe('IEEE half decoding detector', () => {
  it('accepts −2.75 for 0xC180 and recognises typical errors', () => {
    expect(detectHalfDecoding(0xc180, -2.75).correct).toBe(true);
    expect(ids(detectHalfDecoding(0xc180, -1.375))).toEqual(['e5.dec.bias']); // bias 16
    expect(ids(detectHalfDecoding(0xc180, -0.75))).toEqual(['e5.dec.hidden']);
    expect(detectHalfDecoding(0xc180, 5).wrong).toBe(true);
  });
});

describe('IEEE half operation detector', () => {
  it('−304 + 192 = 0xD700', () => {
    expect(detectHalfOperation({ op: 'add', x: 0xdcc0, y: 0x5a00 }, 0xd700).correct).toBe(true);
  });
  it('propagated error from a wrong X encoding is not penalised (UAC-COR-7)', () => {
    // Student encoded 31 as 0x4FA0 (wrong), then computed 0x4FA0 + 1/16 consistently.
    const d = detectHalfOperation({ op: 'add', x: 0x4fc0, y: 0x2c00, studentX: 0x4fa0 }, 0x4fa4);
    expect(d).toMatchObject({ correct: true, errors: [] });
  });
  it('recognises missing alignment and truncation', () => {
    // 31 + 1/16 without alignment: (1.9375 + 1) × 2^4 = 47 → 0x51E0
    expect(ids(detectHalfOperation({ op: 'add', x: 0x4fc0, y: 0x2c00 }, 0x51e0))).toEqual([
      'e5.op.align',
    ]);
    // 1 + 3·2^-12 = 1 + 0.75 ulp: RNE → 0x3C01, truncation → 0x3C00
    expect(detectHalfOperation({ op: 'add', x: 0x3c00, y: 0x1200 }, 0x3c01).correct).toBe(true);
    expect(ids(detectHalfOperation({ op: 'add', x: 0x3c00, y: 0x1200 }, 0x3c00))).toEqual([
      'e5.res.round',
    ]);
  });
  it('overflow not recognised', () => {
    expect(ids(detectHalfOperation({ op: 'add', x: 0x7bff, y: 0x7bff }, 0x7bff))).toEqual([
      'e5.op.overflow',
    ]);
  });
});

describe('two’s complement detectors (E6-ca2, UAC-ENG-2 data)', () => {
  it('interpretation of 111001', () => {
    expect(detectTwosInterpretation('111001', { unsigned: 57, signed: -7 }).correct).toBe(true);
    expect(ids(detectTwosInterpretation('111001', { signed: 57 }))).toEqual(['ca2.int.sign']);
    expect(ids(detectTwosInterpretation('111001', { signed: -25 }))).toEqual(['ca2.int.msb']); // sign-magnitude
  });
  it('representation of 30 and −30 on 6 bits', () => {
    expect(detectTwosRepresentation(30, 6, '011110').correct).toBe(true);
    expect(ids(detectTwosRepresentation(-30, 6, '100001'))).toEqual(['ca2.rep.noplus1']);
    expect(ids(detectTwosRepresentation(40, 6, '101000'))).toEqual(['ca2.rep.range']);
    expect(detectTwosRepresentation(40, 6, 'outOfRange').correct).toBe(true);
  });
  it('sum, propagated operand, carry errors', () => {
    expect(detectTwosOperation('add', '111001', '011110', '010111').correct).toBe(true);
    expect(detectTwosOperation('add', '111001', '011111', '011000', '011111').correct).toBe(true);
    expect(
      detectTwosOperation('add', '111001', '011110', '011111', '011110').errors[0],
    ).toMatchObject({
      itemId: 'ca2.op.carry',
      count: 1,
    });
    // 111001 − 011110 with ~b only: 111001 + 100001 = 011010
    expect(ids(detectTwosOperation('sub', '111001', '011110', '011010'))).toEqual(['ca2.op.sub']);
  });
  it('overflow detected by carry instead of signs', () => {
    // 111001 + 011110: carry out 1, no overflow
    const d = detectTwosOverflow('add', '111001', '011110', true);
    expect(ids(d)).toEqual(['ca2.ovf.missed']);
    expect(d.notes[0]).toMatch(/segni/);
    expect(detectTwosOverflow('add', '011110', '000011', true).correct).toBe(true);
  });
});
