// Automatic correction of an exercise part (PRD F4): parses the answers, runs the
// detector matching the part's Check and maps the found errors onto the rubric items of
// that part. Grading (points) is then done by grading.ts.

import { parseField, stateNamesOf, type FieldParse, type FieldValue } from './answers';
import { cost as exprCost, matchesFunction, parseBool } from './bool';
import {
  detectCanonical,
  detectMinimalPos,
  detectMinimalSop,
  detectOnly,
  detectStepChain,
} from './detect-bool';
import {
  detectHalfDecoding,
  detectHalfEncoding,
  detectHalfOperation,
  detectTwosInterpretation,
  detectTwosOperation,
  detectTwosOverflow,
  detectTwosRepresentation,
} from './detect-numbers';
import type { Answers, Check, Exercise, ExercisePart, SeqRef, ValueItem } from './exercise';
import { checkTriangularTable, minimizeFsm } from './fsm-min';
import { detectMuxNet, detectPla, detectRomContent } from './msi-correct';
import {
  columnFunction,
  detectAutomaton,
  detectAutomatonByName,
  detectEncoding,
  detectExcitation,
  detectSeqEquation,
  detectStateTable,
  encodedTable,
  excitationColumns,
  pinColumns,
  type SeqShape,
} from './seq-correct';
import {
  gradeExercise,
  gradePart,
  resolveRubric,
  roundScore,
  type Detection,
  type ExamRubric,
  type ExerciseGrade,
  type FoundError,
  type PartGrade,
  type ResolvedPart,
} from './grading';
import { minimizePos, minimizeSop } from './minimize';
import { toBase } from './numbers';
import { registerStep, universalStep } from './registers';
import { shortestInputSequence } from './fsm';
import type { BoolExpr, BoolFunction, Fsm, Tri } from './types';

// ---------------------------------------------------------------- rubric of an exercise

const asList = (x: string | string[]) => (Array.isArray(x) ? x : [x]);

/**
 * Resolved rubric part for each exercise part (keyed by exercise part id). Rubric parts
 * listed together are merged; the parts used are rescaled so that they add up to the
 * exercise points (an E2 without the MUX question still gives full marks).
 */
export function resolveExercise(rubric: ExamRubric, ex: Exercise): Record<string, ResolvedPart> {
  const all = resolveRubric(rubric, ex.points);
  const used = new Set<string>();
  const merged: Record<string, ResolvedPart> = {};
  for (const part of ex.parts) {
    const ids = asList(part.rubricPart);
    const parts = ids.map((id) => {
      const p = all.find((x) => x.id === id);
      if (!p) throw new Error(`Rubric part '${id}' not found in rubric '${rubric.id}' (${ex.id})`);
      if (used.has(id)) throw new Error(`Rubric part '${id}' used twice in ${ex.id}`);
      used.add(id);
      return p;
    });
    merged[part.id] = {
      id: ids.join('+'),
      label: parts.map((p) => p.label).join(' + '),
      max: parts.reduce((s, p) => s + p.max, 0),
      items: parts.flatMap((p) => p.items),
    };
  }
  const total = Object.values(merged).reduce((s, p) => s + p.max, 0);
  const scale = total > 0 ? ex.points / total : 1;
  const partsList = Object.values(merged);
  if (Math.abs(scale - 1) < 1e-9) {
    for (const p of partsList) p.max = roundScore(p.max);
  } else {
    for (const p of partsList) {
      p.max = roundScore(p.max * scale);
      p.items = p.items.map((i) => ({
        ...i,
        penalty: roundScore(i.penalty * scale),
        max: i.max === Infinity ? Infinity : roundScore(i.max * scale),
      }));
    }
  }
  const sumMax = roundScore(partsList.reduce((s, p) => s + p.max, 0));
  const diff = roundScore(ex.points - sumMax);
  if (diff !== 0 && partsList.length > 0) {
    const biggest = partsList.reduce((a, b) => (b.max > a.max ? b : a));
    biggest.max = roundScore(biggest.max + diff);
  }
  return merged;
}

// ---------------------------------------------------------------- correction

export interface PartCorrection {
  partId: string;
  /** Fields with an invalid format (UAC-COR-1): the part is not graded until fixed. */
  invalid: Record<string, string>;
  /** Per checked field: correct or not. */
  fieldOk: Record<string, boolean>;
  /** Errors mapped onto the rubric items of the part. */
  errors: FoundError[];
  /** Fraction (0..1) of the part lost to missing answers or errors no rubric item explains. */
  wrongShare: number;
  notes: string[];
  correct: boolean;
}

interface Item {
  fields: string[];
  detect: (v: (id: string) => FieldValue) => Detection;
}

const ok = (): Detection => ({ correct: true, wrong: false, errors: [], notes: [] });
const wrong = (note?: string): Detection => ({
  correct: false,
  wrong: true,
  errors: [],
  notes: note ? [note] : [],
});

function ieeeBits(v: FieldValue): number | undefined {
  return v.kind === 'ieee' ? (v.bits ?? v.hex) : undefined;
}

function expr(v: FieldValue): BoolExpr {
  if (v.kind !== 'boolExpr') throw new Error('Expected a boolExpr field');
  return v.value;
}

function triOf(f: BoolFunction, i: number): Tri {
  if (f.dc.includes(i)) return '-';
  return f.on.includes(i) ? 1 : 0;
}

/** Input sequence vs shortest path from `from` to `to` (ids 'seq.unreached' / 'seq.notshortest'). */
export function detectShortestSequence(
  fsm: Fsm,
  from: string,
  to: string,
  symbols: string[],
): Detection {
  const best = shortestInputSequence(fsm, from, to);
  let s = from;
  const visited = [s];
  for (const x of symbols) {
    const t = fsm.next[s]?.[x];
    if (t === undefined) {
      return {
        correct: false,
        wrong: false,
        errors: [{ itemId: 'seq.unreached' }],
        notes: [`Il simbolo ${x} non è un ingresso valido dallo stato ${s}.`],
      };
    }
    s = t;
    visited.push(s);
  }
  if (s !== to) {
    return {
      correct: false,
      wrong: false,
      errors: [{ itemId: 'seq.unreached' }],
      notes: [`La sequenza porta allo stato ${s} (percorso ${visited.join(' → ')}), non a ${to}.`],
    };
  }
  if (best && symbols.length > best.length) {
    return {
      correct: false,
      wrong: false,
      errors: [{ itemId: 'seq.notshortest' }],
      notes: [
        `La sequenza arriva a ${to} ma non è la più breve: bastano ${best.length} simboli (es. ${best.join(', ')}).`,
      ],
    };
  }
  return ok();
}

/** Truth table column vs function: wrong rows and missed don't cares (generic ids). */
export function detectTruthColumn(f: BoolFunction, answer: Tri[], name: string): Detection {
  const rows: number[] = [];
  const missedDc: number[] = [];
  answer.forEach((a, i) => {
    const e = triOf(f, i);
    if (e === '-') {
      if (a !== '-') missedDc.push(i);
    } else if (a !== e) rows.push(i);
  });
  const errors: FoundError[] = [];
  const notes: string[] = [];
  if (rows.length) {
    errors.push({ itemId: 'tt.row', count: rows.length });
    notes.push(`Colonna ${name}: righe errate ${rows.join(', ')}.`);
  }
  if (missedDc.length) {
    errors.push({ itemId: 'tt.dc' });
    notes.push(`Colonna ${name}: le righe ${missedDc.join(', ')} sono don’t care (–).`);
  }
  const care = answer.length - f.dc.length;
  return { correct: errors.length === 0, wrong: rows.length > care / 2, errors, notes };
}

/** Normal form of a field value for the 'values' check. */
export function valueKey(v: FieldValue): string {
  switch (v.kind) {
    case 'bits':
    case 'choice':
      return v.value;
    case 'integer':
    case 'real':
      return String(v.value);
    case 'sequence':
      return v.symbols.join(',');
    default:
      throw new Error(`Field kind '${v.kind}' not supported by the 'values' check`);
  }
}

/** Number of differing bits/symbols of two answers of the same shape, else null. */
function diffCount(a: string, b: string): number | null {
  const sa = a.includes(',') || b.includes(',') ? a.split(',') : [...a];
  const sb = a.includes(',') || b.includes(',') ? b.split(',') : [...b];
  if (sa.length !== sb.length) return null;
  return sa.filter((x, i) => x !== sb[i]).length;
}

export function detectValue(got: string, it: ValueItem): Detection {
  if (got === it.value) return ok();
  const typical = it.typical?.find((t) => t.value === got);
  if (typical) {
    return {
      correct: false,
      wrong: false,
      errors: [{ itemId: typical.itemId }],
      notes: [typical.note],
    };
  }
  if (!it.errorId) return wrong();
  if (it.nextMap && got.includes(',')) {
    const sa = got.split(',');
    const sb = it.value.split(',');
    if (sa.length === sb.length) {
      let indep = sa[0] !== sb[0] ? 1 : 0;
      let propagated = 0;
      for (let i = 1; i < sa.length; i++) {
        const expectedNext = it.nextMap[sa[i - 1]!];
        if (expectedNext !== undefined) {
          if (sa[i] !== expectedNext) indep++;
          else if (sa[i] !== sb[i]) propagated++;
        } else if (sa[i] !== sb[i]) {
          indep++;
        }
      }
      const count = Math.max(1, indep);
      const notes =
        propagated > 0
          ? [
              `${count} ${count === 1 ? 'errore di transizione' : 'errori di transizione'} (+${propagated} ${propagated === 1 ? 'stato coerente' : 'stati coerenti'} per errore propagato, non penalizzato).`,
            ]
          : [`${count} ${count === 1 ? 'valore errato' : 'valori errati'}.`];
      return {
        correct: false,
        wrong: false,
        errors: [count > 1 ? { itemId: it.errorId, count } : { itemId: it.errorId }],
        notes,
      };
    }
  }
  const n = it.perDiff ? diffCount(got, it.value) : null;
  return {
    correct: false,
    wrong: false,
    errors: [n && n > 1 ? { itemId: it.errorId, count: n } : { itemId: it.errorId }],
    notes: n ? [`${n} ${n === 1 ? 'valore errato' : 'valori errati'}.`] : [],
  };
}

function convertItem(field: string, value: number, raw: string, base: number): Item {
  return {
    fields: [field],
    detect: (v) => {
      const a = v(field);
      const got = a.kind === 'integer' ? a.value : a.kind === 'bits' ? parseInt(a.value, 2) : NaN;
      if (got === value) return ok();
      const want = toBase(Math.abs(value), base);
      const digits = raw
        .replace(/^[+-]|^0x|^0b|h$/gi, '')
        .replace(/[\s_]/g, '')
        .toUpperCase()
        .replace(/^0+(?=.)/, '');
      if (
        want.length > 1 &&
        digits ===
          [...want]
            .reverse()
            .join('')
            .replace(/^0+(?=.)/, '')
      ) {
        return {
          correct: false,
          wrong: false,
          errors: [{ itemId: 'conv.order' }],
          notes: [`Cifre in ordine inverso: il risultato è ${want}.`],
        };
      }
      return wrong(`Il valore corretto è ${want}.`);
    },
  };
}

function itemsOf(check: Check, ex: Exercise, answers: Answers): Item[] {
  const fieldBase = (id: string) => {
    for (const p of ex.parts) {
      const f = p.fields.find((x) => x.id === id);
      if (f?.kind === 'integer') return f.base;
      if (f) return 2;
    }
    return 10;
  };
  switch (check.kind) {
    case 'values':
      return check.items.map((it) => ({
        fields: [it.field],
        detect: (v) => detectValue(valueKey(v(it.field)), it),
      }));
    case 'registerChain':
      return check.ops.map((opSpec, k) => ({
        fields: [opSpec.field],
        detect: (v) => {
          const cur = valueKey(v(opSpec.field));
          if (cur === opSpec.value) return ok();
          if (k > 0) {
            const prevSpec = check.ops[k - 1]!;
            const prevParsed = otherField(ex, prevSpec.field, answers);
            if (prevParsed?.kind === 'bits' && prevParsed.value.length === opSpec.value.length) {
              const prevState = prevParsed.value;
              if (prevState !== prevSpec.value) {
                const nextFromPrev = opSpec.universal
                  ? universalStep(prevState, opSpec.universal.code, opSpec.universal).next
                  : registerStep(prevState, opSpec.op).next;
                if (cur === nextFromPrev) {
                  return {
                    correct: true,
                    wrong: false,
                    errors: [{ itemId: 'reg.bit', propagated: true }],
                    notes: [
                      `Clock ${k + 1}: coerente con lo stato al clock ${k} (errore propagato, non penalizzato).`,
                    ],
                  };
                }
              }
            }
          }
          return detectValue(cur, {
            field: opSpec.field,
            value: opSpec.value,
            ...(opSpec.typical ? { typical: opSpec.typical } : {}),
            errorId: 'reg.bit',
            perDiff: true,
          });
        },
      }));
    case 'convert':
      return check.items.map((it) =>
        convertItem(it.field, it.value, answers[it.field] ?? '', fieldBase(it.field)),
      );
    case 'ca2Interpret': {
      const fields = [check.unsigned, check.signed].filter((x): x is string => !!x);
      return [
        {
          fields,
          detect: (v) => {
            const num = (id?: string) => {
              if (!id) return undefined;
              const x = v(id);
              return x.kind === 'integer' ? x.value : undefined;
            };
            return detectTwosInterpretation(check.bits, {
              ...(check.unsigned ? { unsigned: num(check.unsigned) } : {}),
              ...(check.signed ? { signed: num(check.signed) } : {}),
            });
          },
        },
      ];
    }
    case 'ca2Represent': {
      const declaredOut = !!check.outOfRange && answers[check.outOfRange] === 'yes';
      return [
        {
          fields: declaredOut ? [check.outOfRange!] : [check.field],
          detect: (v) => {
            if (declaredOut) return detectTwosRepresentation(check.value, check.n, 'outOfRange');
            const a = v(check.field);
            return detectTwosRepresentation(check.value, check.n, a.kind === 'bits' ? a.value : '');
          },
        },
      ];
    }
    case 'ca2Operation': {
      let studentB: string | undefined;
      if (check.bFrom) {
        const p = parseField(findField(ex, check.bFrom), answers);
        if (p.status === 'ok' && p.value.kind === 'bits') studentB = p.value.value;
      }
      return check.items.map((it) => ({
        fields: [it.field],
        detect: (v) => {
          const a = v(it.field);
          return detectTwosOperation(
            it.op,
            check.a,
            check.b,
            a.kind === 'bits' ? a.value : '',
            studentB,
          );
        },
      }));
    }
    case 'ca2Overflow':
      return check.items.map((it) => ({
        fields: [it.field],
        detect: (v) => {
          const a = v(it.field);
          return detectTwosOverflow(
            it.op,
            check.a,
            check.b,
            a.kind === 'choice' && a.value === 'yes',
          );
        },
      }));
    case 'halfEncode':
      return check.items.map((it) => ({
        fields: [it.field],
        detect: (v) => {
          const a = v(it.field);
          if (a.kind !== 'ieee') return wrong();
          return detectHalfEncoding(it.value, {
            ...(a.bits !== undefined ? { bits: a.bits } : {}),
            ...(a.hex !== undefined ? { hex: a.hex } : {}),
          });
        },
      }));
    case 'halfDecode':
      return check.items.map((it) => ({
        fields: [it.field],
        detect: (v) => {
          const a = v(it.field);
          return a.kind === 'real' ? detectHalfDecoding(it.bits, a.value) : wrong();
        },
      }));
    case 'halfOperation':
      return check.items.map((it) => ({
        fields: [it.field],
        detect: (v) => {
          const answer = ieeeBits(v(it.field));
          if (answer === undefined) return wrong();
          const student = (id?: string) => {
            if (!id) return undefined;
            const p = parseField(findField(ex, id), answers);
            return p.status === 'ok' ? ieeeBits(p.value) : undefined;
          };
          const sx = student(it.xFrom);
          const sy = student(it.yFrom);
          return detectHalfOperation(
            {
              op: it.op,
              x: it.x,
              y: it.y,
              ...(sx !== undefined ? { studentX: sx } : {}),
              ...(sy !== undefined ? { studentY: sy } : {}),
            },
            answer,
          );
        },
      }));
    case 'truthTable':
      return Object.entries(check.functions).map(([name, f]) => ({
        fields: [check.field],
        detect: (v) => {
          const a = v(check.field);
          if (a.kind !== 'truthTable') return wrong();
          const ans = a.values[name] ?? [];
          const d = detectTruthColumn(f, ans, name);
          if (d.errors.length && check.charFfAlt?.[name]) {
            const hit = check.charFfAlt[name]!.find((alt) =>
              ans.every((cell, i) => {
                const want: Tri = alt.f.dc.includes(i) ? '-' : alt.f.on.includes(i) ? 1 : 0;
                return cell === want;
              }),
            );
            if (hit) {
              return {
                correct: false,
                wrong: false,
                errors: [{ itemId: 'e3.tab.charff' }],
                notes: [`Colonna ${name}: ${hit.label}`],
              };
            }
          }
          return d;
        },
      }));
    case 'minimalSop':
      return check.items.map((it) => ({
        fields: [it.field],
        detect: (v) => detectMinimalSop(expr(v(it.field)), it.f, 'e2.sop'),
      }));
    case 'minimalPos':
      return check.items.map((it) => ({
        fields: [it.field],
        detect: (v) => detectMinimalPos(expr(v(it.field)), it.f),
      }));
    case 'canonical':
      return [
        {
          fields: [check.field],
          detect: (v) => {
            const a = v(check.field);
            if (a.kind !== 'indexList') return wrong();
            return detectCanonical(check.f, check.form, { kind: a.form, indices: a.indices });
          },
        },
      ];
    case 'onlyGates':
      return [
        {
          fields: [check.field],
          detect: (v) => detectOnly(expr(v(check.field)), check.f, check.op),
        },
      ];
    case 'simplified':
      return [
        {
          fields: [check.field],
          detect: (v) => {
            const finalExpr = expr(v(check.field));
            const base = detectSimplified(finalExpr, check);
            if (check.stepsField && check.startExpr) {
              const stepsVal = otherField(ex, check.stepsField, answers);
              const startParsed = parseBool(check.startExpr);
              if (stepsVal?.kind === 'stepChain' && startParsed.ok) {
                const chain = detectStepChain(
                  startParsed.value,
                  stepsVal.steps,
                  finalExpr,
                  check.f.vars,
                );
                return { ...base, notes: [...base.notes, ...chain.notes] };
              }
            }
            return base;
          },
        },
      ];
    case 'shortestSequence': {
      const items: Item[] = [];
      if (check.initialField) {
        const fieldId = check.initialField;
        items.push({
          fields: [fieldId],
          detect: (v) => {
            const a = v(fieldId);
            if (a.kind !== 'bits') return wrong();
            return a.value === check.from
              ? ok()
              : {
                  correct: false,
                  wrong: false,
                  errors: [{ itemId: 'seq.initial' }],
                  notes: [`Lo stato dopo il reset è ${check.from}.`],
                };
          },
        });
      }
      items.push({
        fields: [check.field],
        detect: (v) => {
          const a = v(check.field);
          if (a.kind !== 'sequence') return wrong();
          return detectShortestSequence(check.fsm, check.from, check.to, a.symbols);
        },
      });
      return items;
    }
    case 'automaton':
      return [
        {
          fields: [check.field],
          detect: (v) => {
            const a = v(check.field);
            if (a.kind !== 'fsm') return wrong();
            if (check.byName) return detectAutomatonByName(a.fsm, check.fsm);
            return detectAutomaton(a.fsm, check.fsm, {
              ...(check.model ? { model: check.model } : {}),
              ...(check.minimal ? { minimal: true } : {}),
            });
          },
        },
      ];
    case 'seqTable': {
      const ctx = seqContext(check, ex, answers);
      return [
        {
          fields: [check.encodingField],
          detect: (v) => {
            const a = v(check.encodingField);
            if (a.kind !== 'encoding') return wrong();
            return detectEncoding(
              stateNamesOf(check.fsmField, answers),
              a.codes,
              check.ref.stateVars.length,
            );
          },
        },
        {
          fields: [check.field],
          detect: (v) => {
            const a = v(check.field);
            if (a.kind !== 'truthTable') return wrong();
            return detectStateTable(ctx.encoded(), a.values, ctx.shape);
          },
        },
      ];
    }
    case 'seqExcitation': {
      const ctx = seqContext(check, ex, answers);
      return [
        {
          fields: [check.field],
          detect: (v) => {
            const a = v(check.field);
            if (a.kind !== 'truthTable') return wrong();
            return detectExcitation(
              ctx.next(check.tableField),
              check.ref.ffTypes,
              a.values,
              ctx.shape,
            );
          },
        },
      ];
    }
    case 'seqEquations': {
      const ctx = seqContext(check, ex, answers);
      const pins = new Set(pinColumns(check.ref.ffTypes));
      return check.items.map((it) => ({
        fields: [it.field],
        detect: (v) => {
          const next = ctx.next(check.tableField);
          const cols: Tri[][] = [];
          if (pins.has(it.signal)) {
            const exc = otherField(ex, check.excitationField, answers);
            const own = exc?.kind === 'truthTable' ? exc.values[it.signal] : undefined;
            if (own) cols.push(own);
            cols.push(excitationColumns(next, check.ref.ffTypes, ctx.shape)[it.signal]!);
          } else {
            if (next[it.signal]) cols.push(next[it.signal]!);
            cols.push(ctx.encoded()[it.signal]!);
          }
          return detectSeqEquation(
            expr(v(it.field)),
            it.signal,
            cols.map((c) => columnFunction(c, ctx.shape)),
          );
        },
      }));
    }
    case 'fsmMinimize': {
      const items: Item[] = [
        {
          fields: [check.tableField],
          detect: (v) => {
            const a = v(check.tableField);
            if (a.kind !== 'triangle') return wrong();
            const r = checkTriangularTable(check.fsm, a.cells);
            const bad = [...r.wrong, ...r.missing];
            if (!bad.length) return ok();
            return {
              correct: false,
              wrong: bad.length > Object.keys(a.cells).length / 2,
              errors: [{ itemId: 'fmin.cell', count: bad.length }],
              notes: [`Coppie decise male: ${bad.map((k) => k.replace('|', ', ')).join('; ')}.`],
            };
          },
        },
      ];
      if (check.countField) {
        const id = check.countField;
        items.push({
          fields: [id],
          detect: (v) => {
            const a = v(id);
            const n = minimizeFsm(check.fsm).classes.length;
            if (a.kind === 'integer' && a.value === n) return ok();
            return {
              correct: false,
              wrong: false,
              errors: [{ itemId: 'fmin.count' }],
              notes: [`L’automa minimo ha ${n} stati.`],
            };
          },
        });
      }
      return items;
    }
    case 'muxRealization':
      return [
        {
          fields: [check.field],
          detect: (v) => {
            const a = v(check.field);
            if (a.kind !== 'muxNet') return wrong();
            return detectMuxNet(a.muxes, check.f, { minMux: check.minMux });
          },
        },
      ];
    case 'romRealization':
      return [
        {
          fields: [check.field],
          detect: (v) => {
            const a = v(check.field);
            if (a.kind !== 'truthTable') return wrong();
            return detectRomContent(check.functions, a.values);
          },
        },
      ];
    case 'plaRealization':
      return [
        {
          fields: [check.field],
          detect: (v) => {
            const a = v(check.field);
            if (a.kind !== 'pla') return wrong();
            return detectPla(a.products, a.or, check.functions, {
              minProducts: check.minProducts,
            });
          },
        },
      ];
    case 'equivalent':
    case 'equivalentEach':
      return (check.kind === 'equivalent' ? [check] : check.items).map((it) => ({
        fields: [it.field],
        detect: (v) => {
          const e = expr(v(it.field));
          const m = matchesFunction(e, it.f);
          if (m.equivalent) return ok();
          const typical =
            'typical' in it
              ? it.typical?.find((t) => matchesFunction(e, t.f).equivalent)
              : undefined;
          return typical
            ? {
                correct: false,
                wrong: false,
                errors: [{ itemId: typical.itemId }],
                notes: [typical.note],
              }
            : wrong(
                `Non equivalente: differisce sui mintermini ${m.differences.slice(0, 8).join(', ')}.`,
              );
        },
      }));
  }
}

function detectSimplified(e: BoolExpr, check: Extract<Check, { kind: 'simplified' }>): Detection {
  const m = matchesFunction(e, check.f);
  if (!m.equivalent) {
    return {
      correct: false,
      wrong: false,
      errors: [{ itemId: 'simp.notequiv' }],
      notes: [
        `Non equivalente: differisce sui mintermini ${m.differences.slice(0, 8).join(', ')}.`,
      ],
    };
  }
  const forms = check.form ? [check.form] : (['sop', 'pos'] as const);
  const best = Math.min(
    ...forms.map((form) => (form === 'sop' ? minimizeSop : minimizePos)(check.f).cost.literals),
  );
  const lits = exprCost(e).literals;
  if (lits > best) {
    return {
      correct: false,
      wrong: false,
      errors: [{ itemId: 'simp.notmin' }],
      notes: [`Equivalente ma non minima: ${lits} letterali, ne bastano ${best}.`],
    };
  }
  return ok();
}

/** Parsed value of another field of the exercise, if valid. */
function otherField(ex: Exercise, id: string, answers: Answers): FieldValue | undefined {
  const p = parseField(findField(ex, id), answers);
  return p.status === 'ok' ? p.value : undefined;
}

/**
 * What the later parts of a synthesis are compared with (propagated error, PRD §7): the
 * student's automaton and encoding when both are valid, otherwise the reference; the
 * student's next-state table when filled in, otherwise the one of that automaton.
 */
function seqContext(
  check: { ref: SeqRef; fsmField: string; encodingField: string },
  ex: Exercise,
  answers: Answers,
) {
  const { ref } = check;
  const shape: SeqShape = { stateVars: ref.stateVars, inputs: ref.inputs, outputs: ref.outputs };
  const fsmV = otherField(ex, check.fsmField, answers);
  const encV = otherField(ex, check.encodingField, answers);
  let fsm = ref.fsm;
  let encoding = ref.encoding;
  if (fsmV?.kind === 'fsm' && encV?.kind === 'encoding') {
    const d = detectEncoding(fsmV.fsm.states, encV.codes, ref.stateVars.length);
    if (d.correct) {
      fsm = fsmV.fsm;
      encoding = encV.codes;
    }
  }
  const encoded = () => encodedTable(fsm, encoding, shape);
  const next = (tableField: string): Record<string, Tri[]> => {
    const t = otherField(ex, tableField, answers);
    return t?.kind === 'truthTable' ? t.values : encoded();
  };
  return { shape, encoded, next };
}

function findField(ex: Exercise, id: string) {
  for (const p of ex.parts) {
    const f = p.fields.find((x) => x.id === id);
    if (f) return f;
  }
  throw new Error(`Field '${id}' not found in ${ex.id}`);
}

/** Fallback rubric items by last id segment, when the part has no item with that name. */
const FALLBACK: Record<string, string[]> = {
  literals: ['notmin'],
  cover: ['notmin'],
  nonprime: ['notmin'],
  notmin: ['cover'],
  term: ['form'],
  confused: ['form'],
  output: ['transition'],
};

/**
 * Maps detector item ids onto the items of the rubric part: exact id, else the item with
 * the same last segment ('e2.sop.notequiv' → 'e4.min.notequiv', 'tt.row' → 'e2.tt.row'),
 * else a FALLBACK item ('e6.can.term' → 'e4.alg.form'). Unmapped errors are returned apart.
 */
export function adaptErrors(
  errors: FoundError[],
  itemIds: string[],
): { errors: FoundError[]; unmapped: string[] } {
  const out = new Map<string, FoundError>();
  const unmapped: string[] = [];
  const last = (id: string) => id.slice(id.lastIndexOf('.') + 1);
  for (const err of errors) {
    let id: string | undefined = itemIds.includes(err.itemId) ? err.itemId : undefined;
    id ??= itemIds.find((x) => last(x) === last(err.itemId));
    for (const alt of FALLBACK[last(err.itemId)] ?? []) id ??= itemIds.find((x) => last(x) === alt);
    if (!id) {
      unmapped.push(err.itemId);
      continue;
    }
    const prev = out.get(id);
    if (!prev) {
      out.set(id, { ...err, itemId: id });
    } else if (err.propagated && !prev.propagated) {
      if (err.detail) prev.detail = prev.detail ? `${prev.detail} ${err.detail}` : err.detail;
    } else if (prev.propagated && !err.propagated) {
      const detail = [prev.detail, err.detail].filter(Boolean).join(' ');
      out.set(id, { ...err, itemId: id, ...(detail ? { detail } : {}) });
    } else {
      prev.count = (prev.count ?? 1) + (err.count ?? 1);
      if (err.detail) prev.detail = prev.detail ? `${prev.detail} ${err.detail}` : err.detail;
    }
  }
  return { errors: [...out.values()], unmapped };
}

/**
 * Corrects one automatic or partial part. `itemIds` = ids of the items of the resolved
 * rubric part (see resolveExercise). Self-assessed parts have no correction.
 */
export function correctPart(
  ex: Exercise,
  part: ExercisePart,
  answers: Answers,
  itemIds: string[],
): PartCorrection {
  const result: PartCorrection = {
    partId: part.id,
    invalid: {},
    fieldOk: {},
    errors: [],
    wrongShare: 0,
    notes: [],
    correct: false,
  };
  if (!part.check) return result;
  const parsed = new Map<string, FieldParse>();
  for (const f of part.fields) {
    const p = parseField(f, answers);
    parsed.set(f.id, p);
    if (p.status === 'invalid') result.invalid[f.id] = p.error;
  }
  if (Object.keys(result.invalid).length) return result;

  const items = itemsOf(part.check, ex, answers);
  const found: FoundError[] = [];
  let wrongCount = 0;
  for (const item of items) {
    const missing = item.fields.filter((id) => parsed.get(id)?.status !== 'ok');
    let d: Detection;
    if (missing.length) {
      d = wrong('Risposta mancante.');
    } else {
      d = item.detect((id) => {
        const p = parsed.get(id);
        if (p?.status !== 'ok') throw new Error(`Field '${id}' not parsed`);
        return p.value;
      });
    }
    for (const id of item.fields) result.fieldOk[id] = (result.fieldOk[id] ?? true) && d.correct;
    // An error the rubric of this part does not foresee makes the item count as wrong.
    const unforeseen = adaptErrors(d.errors, itemIds).unmapped.length > 0;
    if (d.wrong || unforeseen) wrongCount++;
    found.push(...d.errors);
    result.notes.push(...d.notes);
  }
  const adapted = adaptErrors(found, itemIds);
  result.errors = adapted.errors;
  result.wrongShare = items.length ? wrongCount / items.length : 0;
  result.correct = wrongCount === 0 && found.length === 0;
  return result;
}

/** Grade of a part from its correction (if any) plus the errors ticked in the checklist. */
export function gradeAnswer(
  part: ResolvedPart,
  correction: PartCorrection | null,
  self: { errors?: FoundError[]; resultOnly?: boolean; notDone?: boolean } = {},
): PartGrade {
  const errors = [...(correction?.errors ?? []), ...(self.errors ?? [])];
  return gradePart(part, errors, {
    ...(self.resultOnly ? { resultOnly: true } : {}),
    ...(self.notDone ? { wrong: true } : {}),
    ...(correction ? { wrongShare: correction.wrongShare } : {}),
  });
}

/** Checklist state of a part: ticked items → occurrences, "solo il risultato", "non svolta". */
export interface SelfInput {
  errors?: Record<string, number>;
  resultOnly?: boolean;
  notDone?: boolean;
}

/** Answers without the fields whose format is invalid (they count as missing). */
export function dropInvalid(ex: Exercise, answers: Answers): Answers {
  const out = { ...answers };
  for (const p of ex.parts)
    for (const f of p.fields)
      if (parseField(f, answers).status === 'invalid')
        for (const k of Object.keys(out)) if (k === f.id || k.startsWith(`${f.id}.`)) delete out[k];
  return out;
}

export interface ExerciseCorrection {
  resolved: Record<string, ResolvedPart>;
  corrections: Record<string, PartCorrection | null>;
  grades: PartGrade[];
  total: ExerciseGrade;
}

/**
 * Corrects a whole exercise: automatic parts plus the self-assessment of each part.
 * Fields with an invalid format must be fixed or dropped first (see dropInvalid).
 */
export function correctExercise(
  rubric: ExamRubric,
  ex: Exercise,
  answers: Answers,
  self: Record<string, SelfInput> = {},
): ExerciseCorrection {
  const resolved = resolveExercise(rubric, ex);
  const corrections: Record<string, PartCorrection | null> = {};
  const grades = ex.parts.map((p) => {
    const r = resolved[p.id]!;
    const corr = p.check
      ? correctPart(
          ex,
          p,
          answers,
          r.items.map((i) => i.id),
        )
      : null;
    corrections[p.id] = corr;
    const s = self[p.id] ?? {};
    return gradeAnswer(r, corr, {
      errors: Object.entries(s.errors ?? {}).map(([itemId, count]) => ({ itemId, count })),
      resultOnly: !!s.resultOnly,
      notDone: !!s.notDone,
    });
  });
  return { resolved, corrections, grades, total: gradeExercise(ex.points, grades) };
}
