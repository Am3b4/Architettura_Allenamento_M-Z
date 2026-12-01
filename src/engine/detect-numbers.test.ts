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
    expect(detectHalfEncoding(-21.76, { bits: 0xcd71, hex: 0xcd71 })).toMatchObject({
      correct: true,
    });
  });
  it('recognises truncation (UAC-ENG-5)', () => {
    const d = detectHalfEncoding(-21.76, { hex: 0xcd70 });
    expect(d.wrong).toBe(false);
    expect(ids(d)).toEqual(['e5.enc.round']);
    expect(d.notes[0]).toBe('Segno corretto, esponente corretto, mantissa errata dal bit 10.');
  });
  it('recognises bias 16, bias 127 and the hidden bit in the mantissa', () => {
    const bias16 = encodeHalfWith(27, { bias: 16 }).bits;
    expect(ids(detectHalfEncoding(27, { bits: bias16 }))).toEqual(['e5.enc.bias']);
    const bias127 = encodeHalfWith(27, { bias: 127 }).bits;
    expect(ids(detectHalfEncoding(27, { bits: bias127 }))).toEqual(['e5.enc.bias']);
    const hidden = encodeHalfWith(27, { hiddenBitInMantissa: true }).bits;
    expect(ids(detectHalfEncoding(27, { bits: hidden }))).toEqual(['e5.enc.hidden']);
  });
  it('recognises a wrong sign', () => {
    expect(ids(detectHalfEncoding(-224, { hex: 0x5b00 }))).toEqual(['e5.enc.sign']);
  });
  it('hex inconsistent with correct fields costs only the hex item', () => {
    const d = detectHalfEncoding(27, { bits: 0x4ec0, hex: 0x4ec1 });
    expect(d).toMatchObject({ correct: false, wrong: false });
    expect(ids(d)).toEqual(['e5.enc.hex']);
  });
  it('unexplained mantissa error is a fraction conversion error; others are wrong', () => {
    expect(ids(detectHalfEncoding(27, { bits: 0x4ea0 }))).toEqual(['e5.enc.fraction']);
    expect(detectHalfEncoding(27, { bits: 0x1234 }).wrong).toBe(true);
  });
  it('describes fields', () => {
    expect(describeFields(compareHalfFields(0x4ec0, 0xcec0))).toBe(
      'Segno errato, esponente corretto, mantissa corretta.',
    );
  });
});

describe('IEEE half decoding detector', () => {
  it('accepts −3.5 for 0xC300 and recognises typical errors', () => {
    expect(detectHalfDecoding(0xc300, -3.5).correct).toBe(true);
    expect(ids(detectHalfDecoding(0xc300, -1.75))).toEqual(['e5.dec.bias']); // bias 16
    expect(detectHalfDecoding(0xc300, -1.75 * 2 ** -111).errors.map((e) => e.itemId)).toEqual([
      'e5.dec.bias',
    ]); // bias 127
    expect(ids(detectHalfDecoding(0xc300, -1.5))).toEqual(['e5.dec.hidden']);
    expect(detectHalfDecoding(0xc300, 5).wrong).toBe(true);
  });
});

describe('IEEE half operation detector', () => {
  it('−224 + 128 = 0xD600', () => {
    expect(detectHalfOperation({ op: 'add', x: 0xdb00, y: 0x5800 }, 0xd600).correct).toBe(true);
  });
  it('propagated error from a wrong X encoding is not penalised (UAC-COR-7)', () => {
    // Student encoded 27 as 0x4EA0 (wrong), then computed 0x4EA0 + 1/8 consistently.
    const d = detectHalfOperation({ op: 'add', x: 0x4ec0, y: 0x3000, studentX: 0x4ea0 }, 0x4ea8);
    expect(d).toMatchObject({ correct: true, errors: [] });
  });
  it('recognises missing alignment and truncation', () => {
    // 27 + 1/8 without alignment: (1.6875 + 1) × 2^4 = 43 → 0x5160
    expect(ids(detectHalfOperation({ op: 'add', x: 0x4ec0, y: 0x3000 }, 0x5160))).toEqual([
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
  it('interpretation of 110101', () => {
    expect(detectTwosInterpretation('110101', { unsigned: 53, signed: -11 }).correct).toBe(true);
    expect(ids(detectTwosInterpretation('110101', { signed: 53 }))).toEqual(['ca2.int.sign']);
    expect(ids(detectTwosInterpretation('110101', { signed: -21 }))).toEqual(['ca2.int.msb']); // sign-magnitude
  });
  it('representation of 26 and −26 on 6 bits', () => {
    expect(detectTwosRepresentation(26, 6, '011010').correct).toBe(true);
    expect(ids(detectTwosRepresentation(-26, 6, '100101'))).toEqual(['ca2.rep.noplus1']);
    expect(ids(detectTwosRepresentation(35, 6, '100011'))).toEqual(['ca2.rep.range']);
    expect(detectTwosRepresentation(35, 6, 'outOfRange').correct).toBe(true);
  });
  it('sum, propagated operand, carry errors', () => {
    expect(detectTwosOperation('add', '110101', '011010', '001111').correct).toBe(true);
    expect(detectTwosOperation('add', '110101', '011011', '010000', '011011').correct).toBe(true);
    expect(
      detectTwosOperation('add', '110101', '011010', '011111', '011010').errors[0],
    ).toMatchObject({
      itemId: 'ca2.op.carry',
      count: 1,
    });
    // 110101 − 011010 with ~b only: 110101 + 100101 = 011010
    expect(ids(detectTwosOperation('sub', '110101', '011010', '011010'))).toEqual(['ca2.op.sub']);
  });
  it('overflow detected by carry instead of signs', () => {
    // 110101 + 011010: carry out 1, no overflow
    const d = detectTwosOverflow('add', '110101', '011010', true);
    expect(ids(d)).toEqual(['ca2.ovf.missed']);
    expect(d.notes[0]).toMatch(/segni/);
    expect(detectTwosOverflow('add', '011010', '001010', true).correct).toBe(true);
  });
});
