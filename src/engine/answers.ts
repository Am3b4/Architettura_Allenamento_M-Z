// Parsing of the answer fields (UAC-COR-1): a malformed input is reported before the
// correction and never counted as an error. Pure functions, used by the UI for live
// validation and by correct.ts for grading.

import { parseBool, parseIndexList, variables } from './bool';
import type { AnswerField, Answers } from './exercise';
import { parseHalf } from './ieee754';
import { parseInBase } from './numbers';
import type { BoolExpr, ParseResult, Tri } from './types';

export type FieldValue =
  | { kind: 'bits'; value: string }
  | { kind: 'integer'; value: number }
  | { kind: 'real'; value: number }
  /** `bits` from the three fields (if all filled) and/or `hex` (if filled). */
  | { kind: 'ieee'; bits?: number; hex?: number }
  | { kind: 'boolExpr'; value: BoolExpr }
  /** One array per output, in field order. */
  | { kind: 'truthTable'; values: Record<string, Tri[]> }
  | { kind: 'indexList'; form: 'sop' | 'pos' | 'unknown'; indices: number[] }
  | { kind: 'choice'; value: string }
  | { kind: 'sequence'; symbols: string[] };

export type FieldParse =
  | { status: 'empty' }
  | { status: 'invalid'; error: string; position?: number }
  | { status: 'ok'; value: FieldValue };

const EMPTY: FieldParse = { status: 'empty' };
const invalid = (error: string, position?: number): FieldParse =>
  position === undefined ? { status: 'invalid', error } : { status: 'invalid', error, position };

const MINUS = /[−–]/g;

/** Integer in base 2/8/10/16, optional sign (base 10 only) and prefixes 0x / 0b. */
export function parseInteger(text: string, base: number): ParseResult<number> {
  let s = text.trim().replace(MINUS, '-').replace(/[\s_]/g, '');
  let sign = 1;
  if (base === 10 && /^[+-]/.test(s)) {
    if (s[0] === '-') sign = -1;
    s = s.slice(1);
  }
  if (base === 16) s = s.replace(/^0x/i, '').replace(/h$/i, '');
  if (base === 2) s = s.replace(/^0b/i, '');
  const r = parseInBase(s, base);
  return r.ok ? { ok: true, value: sign * r.value } : r;
}

/** Real number: "-18,75", "18.75", "-1/16", "3 1/2" is not accepted; "+inf", "-∞", "NaN". */
export function parseReal(text: string): ParseResult<number> {
  const s = text.trim().replace(MINUS, '-').replace(/\s+/g, '');
  if (s === '') return { ok: false, error: 'Inserisci un numero.' };
  if (/^nan$/i.test(s)) return { ok: true, value: NaN };
  const inf = /^([+-]?)(inf|infinito|infinity|∞)$/i.exec(s);
  if (inf) return { ok: true, value: inf[1] === '-' ? -Infinity : Infinity };
  const frac = /^([+-]?)(\d+)\/(\d+)$/.exec(s);
  if (frac) {
    const den = Number(frac[3]);
    if (den === 0) return { ok: false, error: 'Il denominatore non può essere 0.' };
    return { ok: true, value: (frac[1] === '-' ? -1 : 1) * (Number(frac[2]) / den) };
  }
  if (/^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/.test(s))
    return { ok: true, value: Number(s.replace(',', '.')) };
  const bad = s.search(/[^0-9+\-.,/]/);
  return {
    ok: false,
    error: 'Numero non valido: usa ad esempio -18,75 oppure -1/16.',
    ...(bad >= 0 ? { position: bad } : {}),
  };
}

const clean = (s: string | undefined) => (s ?? '').replace(/[\s_]/g, '');

function parseIeee(id: string, answers: Answers): FieldParse {
  const sign = clean(answers[`${id}.sign`]);
  const exp = clean(answers[`${id}.exp`]);
  const man = clean(answers[`${id}.man`]);
  const hexText = (answers[`${id}.hex`] ?? '').trim();
  const anyBits = sign + exp + man !== '';
  if (!anyBits && hexText === '') return EMPTY;
  const value: { kind: 'ieee'; bits?: number; hex?: number } = { kind: 'ieee' };
  if (anyBits) {
    if (!/^[01]$/.test(sign)) return invalid('Segno: un solo bit (0 o 1).');
    if (!/^[01]{5}$/.test(exp))
      return invalid(`Esponente: servono 5 bit (ne hai scritti ${exp.length}).`);
    if (!/^[01]{10}$/.test(man))
      return invalid(`Mantissa: servono 10 bit (ne hai scritti ${man.length}).`);
    value.bits = parseInt(sign + exp + man, 2);
  }
  if (hexText !== '') {
    const h = parseHalf(hexText);
    if (!h.ok) return invalid(`Esadecimale: ${h.error}`);
    value.hex = h.value;
  }
  return { status: 'ok', value };
}

function parseTable(
  field: Extract<AnswerField, { kind: 'truthTable' }>,
  answers: Answers,
): FieldParse {
  const rows = 1 << field.vars.length;
  const values: Record<string, Tri[]> = {};
  let filled = 0;
  for (const out of field.outputs) {
    const s = (answers[`${field.id}.${out}`] ?? '').padEnd(rows, ' ');
    const col: Tri[] = [];
    for (let i = 0; i < rows; i++) {
      const c = s[i];
      if (c === '0' || c === '1') col.push(Number(c) as 0 | 1);
      else if (c === '-' && field.allowDc) col.push('-');
      else if (c === ' ') col.push('-');
      else return invalid(`Valore non valido nella colonna ${out}, riga ${i}.`);
      if (c !== ' ') filled++;
    }
    values[out] = col;
  }
  if (filled === 0) return EMPTY;
  const total = rows * field.outputs.length;
  if (filled < total) return invalid(`Tavola incompleta: ${total - filled} celle vuote.`);
  return { status: 'ok', value: { kind: 'truthTable', values } };
}

/**
 * Sequence of symbols of `width` bits: separated by commas/spaces/semicolons ("01, 11")
 * or written together ("0111", split every `width` bits).
 */
export function parseSequence(text: string, width: number): ParseResult<string[]> {
  const s = text.trim();
  const bad = s.search(/[^01,;\s]/);
  if (bad >= 0)
    return { ok: false, error: 'Usa solo 0 e 1, separati da virgole o spazi.', position: bad };
  const parts = s.split(/[\s,;]+/).filter((x) => x.length > 0);
  const symbols =
    parts.length === 1 && width > 0 && parts[0]!.length > width && parts[0]!.length % width === 0
      ? (parts[0]!.match(new RegExp(`.{${width}}`, 'g')) ?? [])
      : parts;
  const wrong = symbols.find((x) => x.length !== width);
  if (wrong !== undefined)
    return {
      ok: false,
      error: `Ogni simbolo ha ${width} bit ("${wrong}" ne ha ${wrong.length}).`,
    };
  return { ok: true, value: symbols };
}

/** Parses one field of an exercise from the answers (empty / invalid / ok). */
export function parseField(field: AnswerField, answers: Answers): FieldParse {
  if (field.kind === 'ieee') return parseIeee(field.id, answers);
  if (field.kind === 'truthTable') return parseTable(field, answers);
  const text = (answers[field.id] ?? '').trim();
  if (text === '') return EMPTY;
  switch (field.kind) {
    case 'bits': {
      const s = clean(text);
      const bad = s.search(/[^01]/);
      if (bad >= 0) return invalid('Usa solo le cifre 0 e 1.', bad);
      if (s.length !== field.bits)
        return invalid(`Servono esattamente ${field.bits} bit (ne hai scritti ${s.length}).`);
      return { status: 'ok', value: { kind: 'bits', value: s } };
    }
    case 'integer': {
      const r = parseInteger(text, field.base);
      return r.ok
        ? { status: 'ok', value: { kind: 'integer', value: r.value } }
        : invalid(r.error, r.position);
    }
    case 'real': {
      const r = parseReal(text);
      return r.ok
        ? { status: 'ok', value: { kind: 'real', value: r.value } }
        : invalid(r.error, r.position);
    }
    case 'boolExpr': {
      const r = parseBool(text);
      if (!r.ok) return invalid(r.error, r.position);
      const unknown = variables(r.value).filter((v) => !field.vars.includes(v));
      if (unknown.length)
        return invalid(
          `Variabil${unknown.length > 1 ? 'i' : 'e'} non previst${unknown.length > 1 ? 'e' : 'a'}: ${unknown.join(', ')} (usa ${field.vars.join(', ')}).`,
        );
      return { status: 'ok', value: { kind: 'boolExpr', value: r.value } };
    }
    case 'indexList': {
      const r = parseIndexList(text);
      if (!r.ok) return invalid(r.error, r.position);
      if (r.value.dc.length)
        return invalid('Nella forma canonica non vanno indicati i don’t care.');
      return {
        status: 'ok',
        value: { kind: 'indexList', form: r.value.kind, indices: r.value.indices },
      };
    }
    case 'choice':
      return field.options.some((o) => o.value === text)
        ? { status: 'ok', value: { kind: 'choice', value: text } }
        : invalid('Scelta non valida.');
    case 'sequence': {
      const r = parseSequence(text, field.width);
      return r.ok
        ? { status: 'ok', value: { kind: 'sequence', symbols: r.value } }
        : invalid(r.error, r.position);
    }
  }
}
