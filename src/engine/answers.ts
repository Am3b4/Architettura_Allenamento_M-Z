// Parsing of the answer fields (UAC-COR-1): a malformed input is reported before the
// correction and never counted as an error. Pure functions, used by the UI for live
// validation and by correct.ts for grading.

import { parseBool, parseIndexList, variables } from './bool';
import type { AnswerField, Answers } from './exercise';
import { parseHalf } from './ieee754';
import { isProduct, muxName, type MuxSpec } from './msi-correct';
import { parseInBase } from './numbers';
import type { BoolExpr, Fsm, ParseResult, Tri } from './types';

export type FieldValue =
  | { kind: 'bits'; value: string }
  | { kind: 'integer'; value: number }
  | { kind: 'real'; value: number }
  /** `bits` from the three fields (if all filled) and/or `hex` (if filled). */
  | { kind: 'ieee'; bits?: number; hex?: number }
  | { kind: 'boolExpr'; value: BoolExpr }
  | { kind: 'stepChain'; steps: { expr: BoolExpr; rule: string }[] }
  /** One array per output, in field order. */
  | { kind: 'truthTable'; values: Record<string, Tri[]> }
  | { kind: 'indexList'; form: 'sop' | 'pos' | 'unknown'; indices: number[] }
  | { kind: 'choice'; value: string }
  | { kind: 'sequence'; symbols: string[] }
  | { kind: 'fsm'; fsm: Fsm }
  /** Code of each state of the automaton field (all states coded). */
  | { kind: 'encoding'; codes: Record<string, string> }
  /** Pair key (`a|b`) → 'x' (distinguishable) or '=' (equivalent). */
  | { kind: 'triangle'; cells: Record<string, string> }
  | { kind: 'muxNet'; muxes: MuxSpec[] }
  /** Products of the AND plane; `or[output]` = indices of its products. */
  | { kind: 'pla'; products: BoolExpr[]; or: Record<string, number[]> };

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

// ---------------------------------------------------------------- automata

const STATE_NAME = /^[A-Za-z0-9_]{1,12}$/;

/** Number of rows of an 'fsmTable' field (at least 1). */
export function fsmRowCount(id: string, answers: Answers): number {
  const n = Number(answers[`${id}.n`] ?? '1');
  return Number.isInteger(n) && n > 0 ? Math.min(n, 32) : 1;
}

/** State names written in an 'fsmTable' field (non-empty, in row order, no duplicates). */
export function stateNamesOf(id: string, answers: Answers): string[] {
  const out: string[] = [];
  for (let k = 0; k < fsmRowCount(id, answers); k++) {
    const name = (answers[`${id}.${k}.name`] ?? '').trim();
    if (name && STATE_NAME.test(name) && !out.includes(name)) out.push(name);
  }
  return out;
}

function parseFsmTable(
  field: Extract<AnswerField, { kind: 'fsmTable' }>,
  answers: Answers,
): FieldParse {
  const { id, inputs, outputWidth } = field;
  const get = (k: string) => (answers[`${id}.${k}`] ?? '').trim();
  const model = get('model');
  const n = fsmRowCount(id, answers);
  const rows: number[] = [];
  for (let k = 0; k < n; k++) {
    const filled = [
      get(`${k}.name`),
      ...(model === 'moore' ? [get(`${k}.out`)] : []),
      ...inputs.map((x) => get(`${k}.${x}`)),
    ];
    if (filled.some((v) => v !== '')) rows.push(k);
  }
  if (rows.length === 0 && model === '') return EMPTY;
  if (model !== 'mealy' && model !== 'moore') return invalid('Scegli il modello: Mealy o Moore.');
  if (rows.length === 0) return invalid('Scrivi almeno uno stato.');
  const names: string[] = [];
  for (const k of rows) {
    const name = get(`${k}.name`);
    if (!name) return invalid(`Riga ${k + 1}: manca il nome dello stato.`);
    if (!STATE_NAME.test(name))
      return invalid(`Riga ${k + 1}: nome di stato non valido (usa lettere, cifre o _).`);
    if (names.includes(name)) return invalid(`Lo stato ${name} compare due volte.`);
    names.push(name);
  }
  const outRe = new RegExp(`^[01]{${outputWidth}}$`);
  const next: Record<string, Record<string, string>> = {};
  const mealyOut: Record<string, Record<string, string>> = {};
  const mooreOut: Record<string, string> = {};
  for (const k of rows) {
    const s = get(`${k}.name`);
    next[s] = {};
    mealyOut[s] = {};
    if (model === 'moore') {
      const o = get(`${k}.out`).replace(/\s/g, '');
      if (!o) return invalid(`Stato ${s}: manca l’uscita.`);
      if (!outRe.test(o)) return invalid(`Stato ${s}: l’uscita ha ${outputWidth} bit.`);
      mooreOut[s] = o;
    }
    for (const x of inputs) {
      const cell = get(`${k}.${x}`);
      if (!cell) return invalid(`Tabella incompleta: stato ${s}, ingresso ${x}.`);
      let target = cell;
      if (model === 'mealy') {
        const m = /^([^/\s]+)\s*\/\s*([01]+)$/.exec(cell);
        if (!m)
          return invalid(
            `Stato ${s}, ingresso ${x}: scrivi stato futuro / uscita (es. ${names[0]}/${'0'.repeat(outputWidth)}).`,
          );
        if (m[2]!.length !== outputWidth)
          return invalid(`Stato ${s}, ingresso ${x}: l’uscita ha ${outputWidth} bit.`);
        target = m[1]!;
        mealyOut[s]![x] = m[2]!;
      }
      if (!names.includes(target))
        return invalid(`Stato ${s}, ingresso ${x}: lo stato ${target} non è nella tabella.`);
      next[s]![x] = target;
    }
  }
  const base = { states: names, inputs: [...inputs], initial: names[0]!, next };
  const fsm: Fsm =
    model === 'mealy'
      ? { kind: 'mealy', ...base, output: mealyOut }
      : { kind: 'moore', ...base, output: mooreOut };
  return { status: 'ok', value: { kind: 'fsm', fsm } };
}

/** Answers of an 'fsmTable' field describing `fsm` (initial state first). */
export function fsmToAnswers(id: string, fsm: Fsm): Answers {
  const order = fsm.initial
    ? [fsm.initial, ...fsm.states.filter((s) => s !== fsm.initial)]
    : fsm.states;
  const a: Answers = { [`${id}.model`]: fsm.kind, [`${id}.n`]: String(order.length) };
  order.forEach((s, k) => {
    a[`${id}.${k}.name`] = s;
    if (fsm.kind === 'moore') a[`${id}.${k}.out`] = fsm.output[s] ?? '';
    for (const x of fsm.inputs) {
      const t = fsm.next[s]?.[x];
      if (t === undefined) continue;
      a[`${id}.${k}.${x}`] = fsm.kind === 'mealy' ? `${t}/${fsm.output[s]?.[x] ?? ''}` : t;
    }
  });
  return a;
}

function parseEncoding(
  field: Extract<AnswerField, { kind: 'encoding' }>,
  answers: Answers,
): FieldParse {
  const states = stateNamesOf(field.fsmField, answers);
  const w = field.vars.length;
  const codes: Record<string, string> = {};
  const missing: string[] = [];
  for (const s of states) {
    const c = clean(answers[`${field.id}.${s}`]);
    if (!c) {
      missing.push(s);
      continue;
    }
    if (!/^[01]+$/.test(c)) return invalid(`Codice di ${s}: usa solo 0 e 1.`);
    if (c.length !== w)
      return invalid(`Codice di ${s}: servono ${w} bit (${field.vars.join('')}).`);
    codes[s] = c;
  }
  if (Object.keys(codes).length === 0) return EMPTY;
  if (missing.length) return invalid(`Manca il codice di ${missing.join(', ')}.`);
  return { status: 'ok', value: { kind: 'encoding', codes } };
}

function parseTriangle(
  field: Extract<AnswerField, { kind: 'triangle' }>,
  answers: Answers,
): FieldParse {
  const cells: Record<string, string> = {};
  let empty = 0;
  const { states } = field;
  for (let i = 0; i < states.length; i++)
    for (let j = i + 1; j < states.length; j++) {
      const key = `${states[i]}|${states[j]}`;
      const v = (answers[`${field.id}.${key}`] ?? '').trim().toLowerCase();
      if (v === '') empty++;
      else if (v === 'x' || v === '=') cells[key] = v;
      else return invalid(`Coppia ${states[i]}, ${states[j]}: usa X oppure =.`);
    }
  if (Object.keys(cells).length === 0) return EMPTY;
  if (empty) return invalid(`Tabella incompleta: ${empty} coppie da decidere.`);
  return { status: 'ok', value: { kind: 'triangle', cells } };
}

// ---------------------------------------------------------------- MUX / PLA

/** Number of rows (MUX, products) of a list field: `<id>.n`, at least 1. */
export function listCount(id: string, answers: Answers, max = 16): number {
  const n = Number(answers[`${id}.n`] ?? '1');
  return Number.isInteger(n) && n > 0 ? Math.min(n, max) : 1;
}

function parseMuxNet(
  field: Extract<AnswerField, { kind: 'muxNet' }>,
  answers: Answers,
): FieldParse {
  const { id, vars, selectWidth } = field;
  const n = field.select ? 1 : listCount(id, answers, field.maxMux);
  const get = (k: number, c: string) => (answers[`${id}.${k}.${c}`] ?? '').trim();
  const size = 1 << selectWidth;
  const anything = Array.from({ length: n }, (_, k) =>
    [get(k, 'sel'), ...Array.from({ length: size }, (_, i) => get(k, `d${i}`))].some(Boolean),
  ).some(Boolean);
  if (!anything) return EMPTY;
  const muxes: MuxSpec[] = [];
  for (let k = 0; k < n; k++) {
    const name = muxName(k);
    const select =
      field.select ??
      get(k, 'sel')
        .split(/[\s,;]+/)
        .filter(Boolean);
    if (select.length !== selectWidth)
      return invalid(`${name}: servono ${selectWidth} selettor${selectWidth > 1 ? 'i' : 'e'}.`);
    const earlier = Array.from({ length: k }, (_, j) => muxName(j));
    const unknown = select.filter((s) => !vars.includes(s) && !earlier.includes(s));
    if (unknown.length)
      return invalid(
        `${name}: selettore non valido ${unknown.join(', ')} (variabile o uscita di un MUX precedente).`,
      );
    if (new Set(select).size !== select.length) return invalid(`${name}: selettori ripetuti.`);
    const data: BoolExpr[] = [];
    for (let i = 0; i < size; i++) {
      const text = get(k, `d${i}`);
      if (!text) return invalid(`${name}: manca il dato d${i}.`);
      const r = parseBool(text);
      if (!r.ok) return invalid(`${name}, d${i}: ${r.error}`);
      const bad = variables(r.value).filter((v) => !vars.includes(v) && !earlier.includes(v));
      if (bad.length)
        return invalid(
          `${name}, d${i}: ${bad.join(', ')} non è una variabile né l’uscita di un MUX precedente.`,
        );
      data.push(r.value);
    }
    muxes.push({ select, data });
  }
  return { status: 'ok', value: { kind: 'muxNet', muxes } };
}

function parsePla(field: Extract<AnswerField, { kind: 'pla' }>, answers: Answers): FieldParse {
  const { id } = field;
  const n = listCount(id, answers, field.maxProducts + 4);
  const products: BoolExpr[] = [];
  const or: Record<string, number[]> = Object.fromEntries(field.outputs.map((o) => [o, []]));
  for (let k = 0; k < n; k++) {
    const text = (answers[`${id}.${k}.and`] ?? '').trim();
    const outs = field.outputs.filter((o) => answers[`${id}.${k}.${o}`] === '1');
    if (!text) {
      if (outs.length) return invalid(`Prodotto ${k + 1}: scrivi il prodotto del piano AND.`);
      continue;
    }
    const r = parseBool(text);
    if (!r.ok) return invalid(`Prodotto ${k + 1}: ${r.error}`);
    const bad = variables(r.value).filter((v) => !field.inputs.includes(v));
    if (bad.length) return invalid(`Prodotto ${k + 1}: variabile non prevista ${bad.join(', ')}.`);
    if (!isProduct(r.value))
      return invalid(`Prodotto ${k + 1}: nel piano AND va un prodotto di letterali.`);
    for (const o of outs) or[o]!.push(products.length);
    products.push(r.value);
  }
  if (!products.length) return EMPTY;
  return { status: 'ok', value: { kind: 'pla', products, or } };
}

function parseStepChain(
  field: Extract<AnswerField, { kind: 'stepChain' }>,
  answers: Answers,
): FieldParse {
  const { id, vars } = field;
  const n = listCount(id, answers, 16);
  const steps: { expr: BoolExpr; rule: string }[] = [];
  for (let k = 0; k < n; k++) {
    const text = (answers[`${id}.${k}.expr`] ?? '').trim();
    const rule = (answers[`${id}.${k}.rule`] ?? '').trim();
    if (!text && !rule) continue;
    if (!text) return invalid(`Passaggio ${k + 1}: scrivi l’espressione algebrica.`);
    const r = parseBool(text);
    if (!r.ok) return invalid(`Passaggio ${k + 1}: ${r.error}`, r.position);
    const unknown = variables(r.value).filter((v) => !vars.includes(v));
    if (unknown.length)
      return invalid(
        `Passaggio ${k + 1}: variabil${unknown.length > 1 ? 'i' : 'e'} non previst${unknown.length > 1 ? 'e' : 'a'}: ${unknown.join(', ')}.`,
      );
    steps.push({ expr: r.value, rule });
  }
  if (!steps.length) return EMPTY;
  return { status: 'ok', value: { kind: 'stepChain', steps } };
}

/** Parses one field of an exercise from the answers (empty / invalid / ok). */
export function parseField(field: AnswerField, answers: Answers): FieldParse {
  if (field.kind === 'ieee') return parseIeee(field.id, answers);
  if (field.kind === 'truthTable') return parseTable(field, answers);
  if (field.kind === 'fsmTable') return parseFsmTable(field, answers);
  if (field.kind === 'encoding') return parseEncoding(field, answers);
  if (field.kind === 'triangle') return parseTriangle(field, answers);
  if (field.kind === 'muxNet') return parseMuxNet(field, answers);
  if (field.kind === 'pla') return parsePla(field, answers);
  if (field.kind === 'stepChain') return parseStepChain(field, answers);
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
