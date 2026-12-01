// Answer inputs (PRD F4, UAC-COR-1/2): numbers, IEEE half, Boolean expressions with
// preview, truth table grid, index lists, closed choices. Values live in the exercise
// Answers record (see src/engine/exercise.ts); format errors are shown live and are
// never counted as mistakes.

import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  fsmRowCount,
  listCount,
  parseField,
  stateNamesOf,
  type FieldParse,
} from '../../engine/answers';
import { toDisplay } from '../../engine/bool';
import type { AnswerField, Answers } from '../../engine/exercise';
import type { Tri } from '../../engine/types';
import { FigureView } from './FigureView';
import { BoolView, Md } from './Md';

type KmapHelperComp = typeof import('./lab/KmapLab').KmapHelper;
let cachedKmapHelper: KmapHelperComp | null = null;

export interface FieldProps<F extends AnswerField = AnswerField> {
  field: F;
  answers: Answers;
  onChange: (key: string, value: string) => void;
  onPatch?: (patch: Record<string, string>) => void;
  disabled?: boolean;
  showIncomplete?: boolean;
  /** After correction: whether the field was right. */
  verdict?: boolean;
  /** After correction: expected answers map for cell-by-cell diff highlight. */
  expected?: Answers;
}

export const fid = (id: string) => `fld-${id.replace(/[^A-Za-z0-9_-]/g, '_')}`;

function Verdict(props: { verdict?: boolean }) {
  if (props.verdict === undefined) return null;
  return props.verdict ? (
    <span class="verdict ok" role="img" aria-label="corretto">
      ✓
    </span>
  ) : (
    <span class="verdict ko" role="img" aria-label="errato">
      ✗
    </span>
  );
}

function FormatError(props: { id: string; error?: string }) {
  if (!props.error) return null;
  return (
    <p class="field-error" id={`${props.id}-err`} role="status">
      {props.error}
    </p>
  );
}

function errorOf(field: AnswerField, answers: Answers) {
  const p = parseField(field, answers);
  return p.status === 'invalid' ? p : undefined;
}

const PLACEHOLDER: Record<string, string> = {
  bits: 'es. 010110',
  real: 'es. -18,75 oppure -1/16',
  boolExpr: "es. a'b + c(d + e)'",
  indexList: 'es. Σm(1,3,5) oppure 1, 3, 5',
};

function TextField(
  props: FieldProps & {
    inputMode?: 'text' | 'numeric' | 'decimal';
    placeholder?: string;
    parsed?: FieldParse;
    inputRef?: { current: HTMLInputElement | null };
    children?: ComponentChildren;
  },
) {
  const { field, answers, onChange, disabled } = props;
  const id = fid(field.id);
  const parsed = props.parsed ?? parseField(field, answers);
  const err = parsed.status === 'invalid' ? parsed : undefined;
  return (
    <div class="field">
      <label for={id}>
        <Md src={field.label} inline />
      </label>
      <div class="field-row">
        <input
          ref={props.inputRef}
          id={id}
          type="text"
          class="mono"
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          inputMode={props.inputMode ?? 'text'}
          placeholder={props.placeholder}
          value={answers[field.id] ?? ''}
          disabled={disabled}
          aria-invalid={err ? true : undefined}
          aria-describedby={err ? `${id}-err` : undefined}
          onInput={(e) => onChange(field.id, e.currentTarget.value)}
        />
        <Verdict verdict={props.verdict} />
      </div>
      <FormatError id={id} error={err?.error} />
      {props.children}
    </div>
  );
}

const BOOL_KEYS: { label: string; insert: string; cursorBack?: number }[] = [
  { label: "'", insert: "'" },
  { label: '+', insert: ' + ' },
  { label: '·', insert: '*' },
  { label: '^', insert: '^' },
  { label: '(', insert: '(' },
  { label: ')', insert: ')' },
  { label: 'NAND(,)', insert: 'NAND(, )', cursorBack: 3 },
  { label: 'NOR(,)', insert: 'NOR(, )', cursorBack: 3 },
];

function BoolExprField(props: FieldProps<Extract<AnswerField, { kind: 'boolExpr' }>>) {
  const { field, answers, onChange, disabled } = props;
  const id = fid(field.id);
  const inputRef = useRef<HTMLInputElement>(null);
  const text = answers[field.id] ?? '';
  const parsed = parseField(field, answers);
  const err = parsed.status === 'invalid' ? parsed : undefined;
  const lead = text.length - text.trimStart().length;
  const pos = err?.position !== undefined ? err.position + lead : undefined;
  const displayNodes = useMemo(
    () =>
      parsed.status === 'ok' && parsed.value.kind === 'boolExpr'
        ? toDisplay(parsed.value.value)
        : null,
    [parsed],
  );
  const insertToken = (token: string, cursorBack = 0) => {
    const el = inputRef.current;
    const cur = answers[field.id] ?? '';
    const start = el?.selectionStart ?? cur.length;
    const end = el?.selectionEnd ?? start;
    const next = cur.slice(0, start) + token + cur.slice(end);
    const nextPos = start + token.length - cursorBack;
    onChange(field.id, next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(nextPos, nextPos);
    });
  };
  return (
    <TextField {...props} inputRef={inputRef} placeholder={PLACEHOLDER.boolExpr} parsed={parsed}>
      {!disabled && (
        <div class="bool-keypad" role="group" aria-label="Simboli booleani">
          {BOOL_KEYS.map((k) => (
            <button
              key={k.label}
              type="button"
              class="btn small"
              onClick={() => insertToken(k.insert, k.cursorBack)}
            >
              {k.label}
            </button>
          ))}
        </div>
      )}
      {displayNodes && (
        <p class="preview" aria-live="polite">
          Anteprima: <BoolView nodes={displayNodes} />
        </p>
      )}
      {pos !== undefined && (
        <p class="error-pos mono" aria-hidden="true" id={`${id}-pos`}>
          {text.slice(0, pos)}
          <mark>{text[pos] ?? ' '}</mark>
          {text.slice(pos + 1)}
        </p>
      )}
      <p class="hint">
        Variabili: {field.vars.join(', ')}. Negazione <kbd>a'</kbd> o <kbd>!a</kbd>, AND{' '}
        <kbd>ab</kbd> o <kbd>a*b</kbd>, OR <kbd>+</kbd>, XOR <kbd>^</kbd>, <kbd>NAND(a,b)</kbd>,{' '}
        <kbd>NOR(a,b)</kbd>.
      </p>
    </TextField>
  );
}

function IeeeField(props: FieldProps<Extract<AnswerField, { kind: 'ieee' }>>) {
  const { field, answers, onChange, disabled } = props;
  const id = fid(field.id);
  const err = errorOf(field, answers);
  const sub = (key: string, label: string, size: number, placeholder: string, first = false) => (
    <label class="ieee-part">
      <span>{label}</span>
      <input
        id={first ? id : undefined}
        type="text"
        class="mono"
        size={size}
        autocomplete="off"
        autocapitalize={key === 'hex' ? 'characters' : 'off'}
        spellcheck={false}
        inputMode={key === 'hex' ? 'text' : 'numeric'}
        placeholder={placeholder}
        value={answers[`${field.id}.${key}`] ?? ''}
        disabled={disabled}
        aria-invalid={err ? true : undefined}
        aria-describedby={err ? `${id}-err` : undefined}
        onInput={(e) => onChange(`${field.id}.${key}`, e.currentTarget.value)}
      />
    </label>
  );
  return (
    <fieldset class="field ieee">
      <legend>
        <Md src={field.label} inline /> <Verdict verdict={props.verdict} />
      </legend>
      <div class="ieee-row">
        {sub('sign', 'Segno', 2, '1 bit', true)}
        {sub('exp', 'Esponente (5 bit)', 7, '5 bit')}
        {sub('man', 'Mantissa (10 bit)', 12, '10 bit')}
      </div>
      <div class="ieee-row">{sub('hex', 'Esadecimale', 8, '4 cifre')}</div>
      <p class="hint">Compila i tre campi, l’esadecimale o entrambi.</p>
      <FormatError id={id} error={err?.error} />
    </fieldset>
  );
}

const CYCLE_DC = [' ', '0', '1', '-'];
const CYCLE = [' ', '0', '1'];

function TruthTableField(props: FieldProps<Extract<AnswerField, { kind: 'truthTable' }>>) {
  const { field, answers, onChange, disabled, showIncomplete } = props;
  const id = fid(field.id);
  const n = field.vars.length;
  const rows = 1 << n;
  const err = errorOf(field, answers);
  const col = (out: string) => (answers[`${field.id}.${out}`] ?? '').padEnd(rows, ' ');
  const set = (out: string, row: number, c: string) => {
    const s = col(out);
    onChange(`${field.id}.${out}`, s.slice(0, row) + c + s.slice(row + 1));
  };
  const cycle = field.allowDc ? CYCLE_DC : CYCLE;
  const cellId = (out: string, row: number) =>
    row === 0 && out === field.outputs[0] ? id : `${id}-${out}-${row}`;
  const onKey = (out: string, row: number) => (e: KeyboardEvent) => {
    const k = e.key;
    let c: string | null = null;
    if (k === '0' || k === '1') c = k;
    else if (field.allowDc && (k === '-' || k === 'x' || k === 'X')) c = '-';
    else if (k === 'Backspace' || k === 'Delete') c = ' ';
    const move = (dr: number, dc = 0) => {
      const colIdx = field.outputs.indexOf(out);
      const nextOut = field.outputs[colIdx + dc];
      if (!nextOut) return;
      const nextRow = Math.max(0, Math.min(rows - 1, row + dr));
      document.getElementById(cellId(nextOut, nextRow))?.focus();
    };
    if (c !== null) {
      e.preventDefault();
      set(out, row, c);
      if (c !== ' ' && row + 1 < rows) move(1);
    } else if (k === 'ArrowDown') {
      e.preventDefault();
      move(1);
    } else if (k === 'ArrowUp') {
      e.preventDefault();
      move(-1);
    } else if (k === 'ArrowRight') {
      e.preventDefault();
      move(0, 1);
    } else if (k === 'ArrowLeft') {
      e.preventDefault();
      move(0, -1);
    }
  };
  const incomplete = err?.error.startsWith('Tavola incompleta');
  const canKmap = field.vars.length >= 2 && field.vars.length <= 4 && field.outputs.length <= 2;
  const [kmapOpen, setKmapOpen] = useState(false);
  const [KmapComp, setKmapComp] = useState<KmapHelperComp | null>(() => cachedKmapHelper);
  useEffect(() => {
    if (!kmapOpen || cachedKmapHelper) return;
    let alive = true;
    void import('./lab/KmapLab')
      .then((m) => {
        cachedKmapHelper = m.KmapHelper;
        if (alive) setKmapComp(() => m.KmapHelper);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [kmapOpen]);
  return (
    <fieldset class="field">
      <legend>
        <Md src={field.label} inline /> <Verdict verdict={props.verdict} />
      </legend>
      <p class="hint">
        Clic per cambiare valore, oppure tasti <kbd>0</kbd> <kbd>1</kbd>
        {field.allowDc && (
          <>
            {' '}
            <kbd>-</kbd> (don’t care)
          </>
        )}{' '}
        e frecce.
      </p>
      <div class="scroll-x">
        <table class="tt">
          <thead>
            <tr>
              <th scope="col">#</th>
              {field.vars.map((v) => (
                <th scope="col" key={v}>
                  {v}
                </th>
              ))}
              {field.outputs.map((o) => (
                <th scope="col" class="tt-out" key={o}>
                  {o}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, r) => (
              <tr key={r}>
                <td class="muted">{r}</td>
                {field.vars.map((v, k) => (
                  <td key={v}>{(r >> (n - 1 - k)) & 1}</td>
                ))}
                {field.outputs.map((o) => {
                  const c = col(o)[r] ?? ' ';
                  const expVal = props.expected?.[`${field.id}.${o}`]?.[r];
                  const hasDiff = Boolean(disabled && expVal !== undefined && c !== ' ');
                  const isOk = hasDiff && c === expVal;
                  const diffCls = hasDiff ? (isOk ? ' cell-ok' : ' cell-ko') : '';
                  return (
                    <td key={o} class="tt-out">
                      <button
                        type="button"
                        id={cellId(o, r)}
                        class={`tt-cell mono${diffCls}`}
                        disabled={disabled}
                        title={
                          hasDiff && !isOk ? `Atteso: ${expVal === '-' ? '–' : expVal}` : undefined
                        }
                        aria-label={`${o}, riga ${r}: ${c === ' ' ? 'vuoto' : c === '-' ? 'don’t care' : c}`}
                        onClick={() => set(o, r, cycle[(cycle.indexOf(c) + 1) % cycle.length]!)}
                        onKeyDown={onKey(o, r)}
                      >
                        {c === '-' ? '–' : c}
                        {hasDiff && !isOk && (
                          <span class="cell-exp">→{expVal === '-' ? '–' : expVal}</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <FormatError id={id} error={err && (!incomplete || showIncomplete) ? err.error : undefined} />
      {incomplete && !showIncomplete && <p class="hint">{err!.error}</p>}
      {canKmap && (
        <details class="kmap-helper" onToggle={(e) => setKmapOpen(e.currentTarget.open)}>
          <summary>Visualizza come mappa di Karnaugh</summary>
          {kmapOpen &&
            (KmapComp ? (
              field.outputs.map((o) => {
                const tri: Tri[] = [...col(o)].map((ch) => (ch === '0' ? 0 : ch === '1' ? 1 : '-'));
                return <KmapComp key={o} vars={field.vars} values={tri} outputName={o} />;
              })
            ) : (
              <p class="hint">Caricamento mappa…</p>
            ))}
        </details>
      )}
    </fieldset>
  );
}

function ChoiceField(props: FieldProps<Extract<AnswerField, { kind: 'choice' }>>) {
  const { field, answers, onChange, disabled } = props;
  const name = fid(field.id);
  return (
    <fieldset class="field choice">
      <legend>
        <Md src={field.label} inline /> <Verdict verdict={props.verdict} />
      </legend>
      {field.options.map((o, idx) => (
        <label key={o.value} class="choice-opt">
          <input
            id={idx === 0 ? name : undefined}
            type="radio"
            name={name}
            value={o.value}
            checked={answers[field.id] === o.value}
            disabled={disabled}
            onChange={() => onChange(field.id, o.value)}
          />{' '}
          {o.label}
        </label>
      ))}
      {answers[field.id] && !disabled && (
        <button type="button" class="link-btn" onClick={() => onChange(field.id, '')}>
          Annulla scelta
        </button>
      )}
    </fieldset>
  );
}

/** Automaton as a transition table: one row per state, the first is the initial state. */
function FsmTableField(props: FieldProps<Extract<AnswerField, { kind: 'fsmTable' }>>) {
  const { field, answers, onChange, onPatch, disabled } = props;
  const id = fid(field.id);
  const parsed = parseField(field, answers);
  const err = parsed.status === 'invalid' ? parsed : undefined;
  const [previewOpen, setPreviewOpen] = useState(false);
  const previewFsm =
    parsed.status === 'ok' && parsed.value.kind === 'fsm' ? parsed.value.fsm : null;
  const previewFigure = useMemo(
    () =>
      previewFsm ? ({ kind: 'fsm', fsm: previewFsm, caption: 'Il tuo automa' } as const) : null,
    [previewFsm],
  );
  const n = fsmRowCount(field.id, answers);
  const model = answers[`${field.id}.model`] ?? '';
  const cols = ['name', 'out', ...field.inputs];
  const key = (k: number, c: string) => `${field.id}.${k}.${c}`;
  const setN = (v: number) => onChange(`${field.id}.n`, String(v));
  const removeRow = (k: number) => {
    const patch: Record<string, string> = {};
    for (let j = k; j < n - 1; j++)
      for (const c of cols) patch[key(j, c)] = answers[key(j + 1, c)] ?? '';
    for (const c of cols) patch[key(n - 1, c)] = '';
    patch[`${field.id}.n`] = String(Math.max(1, n - 1));
    if (onPatch) onPatch(patch);
    else for (const [pk, pv] of Object.entries(patch)) onChange(pk, pv);
  };
  const input = (k: number, c: string, label: string, size: number, placeholder = '') => (
    <input
      type="text"
      class="mono"
      size={size}
      autocomplete="off"
      autocapitalize="off"
      spellcheck={false}
      aria-label={label}
      placeholder={placeholder}
      value={answers[key(k, c)] ?? ''}
      disabled={disabled}
      onInput={(e) => onChange(key(k, c), e.currentTarget.value)}
    />
  );
  const w = field.outputWidth;
  return (
    <fieldset class="field fsm-table" aria-describedby={err ? `${id}-err` : undefined}>
      <legend>
        <Md src={field.label} inline /> <Verdict verdict={props.verdict} />
      </legend>
      <div class="choice">
        {(['mealy', 'moore'] as const).map((m) => (
          <label key={m} class="choice-opt">
            <input
              id={m === 'mealy' ? id : undefined}
              type="radio"
              name={`${id}-model`}
              value={m}
              checked={model === m}
              disabled={disabled}
              onChange={() => onChange(`${field.id}.model`, m)}
            />{' '}
            {m === 'mealy' ? 'Mealy' : 'Moore'}
          </label>
        ))}
      </div>
      <p class="hint">
        Prima riga = stato iniziale. Nomi liberi (lettere, cifre).{' '}
        {model === 'moore'
          ? 'Nelle celle lo stato futuro; l’uscita nella colonna «Uscita».'
          : `Nelle celle stato futuro / uscita, es. B/${'0'.repeat(w)}.`}
      </p>
      <div class="scroll-x">
        <table class="tt fsm-grid">
          <thead>
            <tr>
              <th scope="col">Stato</th>
              {model === 'moore' && <th scope="col">Uscita</th>}
              {field.inputs.map((x) => (
                <th scope="col" key={x} class="mono">
                  {x}
                </th>
              ))}
              <th scope="col">
                <span class="visually-hidden">Azioni</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: n }, (_, k) => {
              const name = (answers[key(k, 'name')] ?? '').trim() || `riga ${k + 1}`;
              return (
                <tr key={k}>
                  <td>
                    {input(k, 'name', `Nome dello stato, riga ${k + 1}`, 4, k === 0 ? 'A' : '')}
                  </td>
                  {model === 'moore' && <td>{input(k, 'out', `Uscita di ${name}`, w + 1)}</td>}
                  {field.inputs.map((x) => (
                    <td key={x}>
                      {input(
                        k,
                        x,
                        `${name}, ingresso ${x}: ${model === 'moore' ? 'stato futuro' : 'stato futuro / uscita'}`,
                        model === 'moore' ? 4 : 5 + w,
                      )}
                    </td>
                  ))}
                  <td>
                    {n > 1 && !disabled && (
                      <button
                        type="button"
                        class="link-btn"
                        aria-label={`Elimina ${name}`}
                        onClick={() => removeRow(k)}
                      >
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!disabled && n < 16 && (
        <button type="button" class="link-btn" onClick={() => setN(n + 1)}>
          + Aggiungi stato
        </button>
      )}
      <FormatError id={id} error={err?.error} />
      {previewFigure && (
        <details class="fsm-preview" onToggle={(e) => setPreviewOpen(e.currentTarget.open)}>
          <summary>Anteprima del diagramma</summary>
          {previewOpen && <FigureView figure={previewFigure} />}
        </details>
      )}
    </fieldset>
  );
}

/** One code per state of the automaton written in another field. */
function EncodingField(props: FieldProps<Extract<AnswerField, { kind: 'encoding' }>>) {
  const { field, answers, onChange, disabled } = props;
  const id = fid(field.id);
  const err = errorOf(field, answers);
  const states = stateNamesOf(field.fsmField, answers);
  const w = field.vars.length;
  return (
    <fieldset class="field">
      <legend>
        <Md src={field.label} inline /> <Verdict verdict={props.verdict} />
      </legend>
      {states.length === 0 ? (
        <p class="hint">Scrivi prima gli stati dell’automa: qui comparirà un codice per ognuno.</p>
      ) : (
        <div class="ieee-row">
          {states.map((s, idx) => (
            <label key={s} class="ieee-part">
              <span class="mono">{s}</span>
              <input
                id={idx === 0 ? id : undefined}
                type="text"
                class="mono"
                size={w + 2}
                autocomplete="off"
                spellcheck={false}
                inputMode="numeric"
                placeholder={`${w} bit`}
                value={answers[`${field.id}.${s}`] ?? ''}
                disabled={disabled}
                aria-invalid={err ? true : undefined}
                aria-describedby={err ? `${id}-err` : undefined}
                onInput={(e) => onChange(`${field.id}.${s}`, e.currentTarget.value)}
              />
            </label>
          ))}
        </div>
      )}
      <FormatError id={id} error={err?.error} />
    </fieldset>
  );
}

const TRI_CYCLE = ['', 'x', '='];

/** Triangular table of state pairs: X = distinguishable, = equivalent. */
function TriangleField(props: FieldProps<Extract<AnswerField, { kind: 'triangle' }>>) {
  const { field, answers, onChange, disabled, showIncomplete } = props;
  const id = fid(field.id);
  const err = errorOf(field, answers);
  const { states } = field;
  const k = (a: string, b: string) => `${field.id}.${a}|${b}`;
  const keyOf = (e: KeyboardEvent): string | null => {
    if (e.key === 'x' || e.key === 'X') return 'x';
    if (e.key === '=') return '=';
    if (e.key === 'Backspace' || e.key === 'Delete') return '';
    return null;
  };
  const cellId = (i: number, ai: number) => (i === 0 && ai === 0 ? id : `${id}-${i}-${ai}`);
  const moveCell = (i: number, ai: number, dr: number, dc: number) => {
    const maxRow = states.length - 2;
    const nr = Math.max(0, Math.min(maxRow, i + dr));
    const nc = Math.max(0, Math.min(nr, ai + dc));
    document.getElementById(cellId(nr, nc))?.focus();
  };
  const incomplete = err?.error.startsWith('Tabella incompleta');
  return (
    <fieldset class="field">
      <legend>
        <Md src={field.label} inline /> <Verdict verdict={props.verdict} />
      </legend>
      <p class="hint">
        Clic su una cella per scegliere <kbd>X</kbd> (distinguibili) o <kbd>=</kbd> (equivalenti);
        da tastiera <kbd>x</kbd>, <kbd>=</kbd>, <kbd>Backspace</kbd> e frecce.
      </p>
      <div class="scroll-x">
        <table class="tt triangle">
          <tbody>
            {states.slice(1).map((b, i) => (
              <tr key={b}>
                <th scope="row" class="mono">
                  {b}
                </th>
                {states.slice(0, i + 1).map((a, ai) => {
                  const v = (answers[k(a, b)] ?? '').toLowerCase();
                  const label = v === 'x' ? 'distinguibili' : v === '=' ? 'equivalenti' : 'vuoto';
                  const expRaw = props.expected?.[k(a, b)]?.toLowerCase();
                  const hasDiff = Boolean(disabled && expRaw && v);
                  const isOk = hasDiff && v === expRaw;
                  const diffCls = hasDiff ? (isOk ? ' cell-ok' : ' cell-ko') : '';
                  return (
                    <td key={a}>
                      <button
                        type="button"
                        id={cellId(i, ai)}
                        class={`tt-cell mono${diffCls}`}
                        disabled={disabled}
                        title={
                          hasDiff && !isOk ? `Atteso: ${expRaw === 'x' ? 'X' : expRaw}` : undefined
                        }
                        aria-label={`Coppia ${a}, ${b}: ${label}`}
                        onClick={() =>
                          onChange(
                            k(a, b),
                            TRI_CYCLE[(TRI_CYCLE.indexOf(v) + 1) % TRI_CYCLE.length]!,
                          )
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            moveCell(i, ai, 1, 0);
                            return;
                          }
                          if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            moveCell(i, ai, -1, 0);
                            return;
                          }
                          if (e.key === 'ArrowRight') {
                            e.preventDefault();
                            moveCell(i, ai, 0, 1);
                            return;
                          }
                          if (e.key === 'ArrowLeft') {
                            e.preventDefault();
                            moveCell(i, ai, 0, -1);
                            return;
                          }
                          const c = keyOf(e);
                          if (c !== null) {
                            e.preventDefault();
                            onChange(k(a, b), c);
                          }
                        }}
                      >
                        {v === 'x' ? 'X' : v}
                        {hasDiff && !isOk && (
                          <span class="cell-exp">→{expRaw === 'x' ? 'X' : expRaw}</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td />
              {states.slice(0, -1).map((a) => (
                <th scope="col" key={a} class="mono">
                  {a}
                </th>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <FormatError id={id} error={err && (!incomplete || showIncomplete) ? err.error : undefined} />
      {incomplete && !showIncomplete && <p class="hint">{err!.error}</p>}
    </fieldset>
  );
}

/** Shifts rows k+1.. of a list field up by one and decrements `<id>.n`. */
function removeListRow(
  id: string,
  n: number,
  k: number,
  cols: string[],
  answers: Answers,
  onChange: (key: string, value: string) => void,
  onPatch?: (patch: Record<string, string>) => void,
) {
  const patch: Record<string, string> = {};
  for (let j = k; j < n - 1; j++)
    for (const c of cols) patch[`${id}.${j}.${c}`] = answers[`${id}.${j + 1}.${c}`] ?? '';
  for (const c of cols) patch[`${id}.${n - 1}.${c}`] = '';
  patch[`${id}.n`] = String(Math.max(1, n - 1));
  if (onPatch) onPatch(patch);
  else for (const [pk, pv] of Object.entries(patch)) onChange(pk, pv);
}

/** Network of multiplexers: selectors and data inputs of each MUX (the last is the output). */
function MuxNetField(props: FieldProps<Extract<AnswerField, { kind: 'muxNet' }>>) {
  const { field, answers, onChange, onPatch, disabled } = props;
  const id = fid(field.id);
  const err = errorOf(field, answers);
  const fixed = field.select;
  const n = fixed ? 1 : listCount(field.id, answers, field.maxMux);
  const size = 1 << field.selectWidth;
  const cols = ['sel', ...Array.from({ length: size }, (_, i) => `d${i}`)];
  const key = (k: number, c: string) => `${field.id}.${k}.${c}`;
  const text = (
    k: number,
    c: string,
    label: string,
    sz: number,
    placeholder = '',
    ctrlId?: string,
  ) => (
    <input
      id={ctrlId}
      type="text"
      class="mono"
      size={sz}
      autocomplete="off"
      autocapitalize="off"
      spellcheck={false}
      aria-label={label}
      placeholder={placeholder}
      value={answers[key(k, c)] ?? ''}
      disabled={disabled}
      onInput={(e) => onChange(key(k, c), e.currentTarget.value)}
    />
  );
  return (
    <fieldset class="field" aria-describedby={err ? `${id}-err` : undefined}>
      <legend>
        <Md src={field.label} inline /> <Verdict verdict={props.verdict} />
      </legend>
      <p class="hint">
        Dati: <kbd>0</kbd>, <kbd>1</kbd>, una variabile o la sua negata (<kbd>c'</kbd>)
        {fixed ? (
          ''
        ) : (
          <>
            , oppure l’uscita di un MUX precedente (<kbd>M1</kbd>, <kbd>M1'</kbd>)
          </>
        )}
        .
        {fixed
          ? ` Selettori: ${fixed.join(', ')} (il primo è il più significativo).`
          : ' Selettori: variabili o uscite di MUX precedenti, il primo è il più significativo. L’uscita è l’ultimo MUX.'}
      </p>
      {Array.from({ length: n }, (_, k) => (
        <div class="mux-box" key={k}>
          <div class="ieee-row">
            <strong class="mono">M{k + 1}</strong>
            {!fixed && (
              <label class="ieee-part">
                <span>Selettor{field.selectWidth > 1 ? 'i' : 'e'}</span>
                {text(
                  k,
                  'sel',
                  `Selettori di M${k + 1}`,
                  8,
                  field.selectWidth > 1 ? 'a, b' : 'a',
                  k === 0 ? id : undefined,
                )}
              </label>
            )}
            {Array.from({ length: size }, (_, i) => (
              <label class="ieee-part" key={i}>
                <span class="mono">d{i}</span>
                {text(
                  k,
                  `d${i}`,
                  `M${k + 1}, dato d${i}`,
                  4,
                  '',
                  fixed && k === 0 && i === 0 ? id : undefined,
                )}
              </label>
            ))}
            {!fixed && n > 1 && !disabled && (
              <button
                type="button"
                class="link-btn"
                aria-label={`Elimina M${k + 1}`}
                onClick={() => removeListRow(field.id, n, k, cols, answers, onChange, onPatch)}
              >
                ✕
              </button>
            )}
          </div>
        </div>
      ))}
      {!fixed && !disabled && n < field.maxMux && (
        <button
          type="button"
          class="link-btn"
          onClick={() => onChange(`${field.id}.n`, String(n + 1))}
        >
          + Aggiungi MUX
        </button>
      )}
      <FormatError id={id} error={err?.error} />
    </fieldset>
  );
}

/** PLA: one row per product of the AND plane, one checkbox per output of the OR plane. */
function PlaField(props: FieldProps<Extract<AnswerField, { kind: 'pla' }>>) {
  const { field, answers, onChange, onPatch, disabled } = props;
  const id = fid(field.id);
  const err = errorOf(field, answers);
  const n = listCount(field.id, answers, field.maxProducts);
  const cols = ['and', ...field.outputs];
  const key = (k: number, c: string) => `${field.id}.${k}.${c}`;
  return (
    <fieldset class="field" aria-describedby={err ? `${id}-err` : undefined}>
      <legend>
        <Md src={field.label} inline /> <Verdict verdict={props.verdict} />
      </legend>
      <p class="hint">
        Un prodotto di letterali per riga (es. <kbd>{field.inputs.slice(0, 2).join('')}'</kbd>);
        spunta le uscite che lo usano nel piano OR. Variabili: {field.inputs.join(', ')}.
      </p>
      <div class="scroll-x">
        <table class="tt fsm-grid">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Piano AND</th>
              {field.outputs.map((o) => (
                <th scope="col" class="tt-out" key={o}>
                  {o}
                </th>
              ))}
              <th scope="col">
                <span class="visually-hidden">Azioni</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: n }, (_, k) => (
              <tr key={k}>
                <td class="muted">P{k + 1}</td>
                <td>
                  <input
                    id={k === 0 ? id : undefined}
                    type="text"
                    class="mono"
                    size={10}
                    autocomplete="off"
                    autocapitalize="off"
                    spellcheck={false}
                    aria-label={`Prodotto P${k + 1}`}
                    value={answers[key(k, 'and')] ?? ''}
                    disabled={disabled}
                    onInput={(e) => onChange(key(k, 'and'), e.currentTarget.value)}
                  />
                </td>
                {field.outputs.map((o) => (
                  <td class="tt-out" key={o}>
                    <input
                      type="checkbox"
                      aria-label={`P${k + 1} nell'uscita ${o}`}
                      checked={answers[key(k, o)] === '1'}
                      disabled={disabled}
                      onChange={(e) => onChange(key(k, o), e.currentTarget.checked ? '1' : '')}
                    />
                  </td>
                ))}
                <td>
                  {n > 1 && !disabled && (
                    <button
                      type="button"
                      class="link-btn"
                      aria-label={`Elimina P${k + 1}`}
                      onClick={() =>
                        removeListRow(field.id, n, k, cols, answers, onChange, onPatch)
                      }
                    >
                      ✕
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!disabled && n < field.maxProducts && (
        <button
          type="button"
          class="link-btn"
          onClick={() => onChange(`${field.id}.n`, String(n + 1))}
        >
          + Aggiungi prodotto
        </button>
      )}
      <FormatError id={id} error={err?.error} />
    </fieldset>
  );
}

const BASE_NAME: Record<number, string> = {
  2: 'binario',
  8: 'ottale',
  10: 'decimale',
  16: 'esadecimale',
};

/** Chain of optional algebraic simplification steps with theorem/rule name and live preview. */
function StepChainField(props: FieldProps<Extract<AnswerField, { kind: 'stepChain' }>>) {
  const { field, answers, onChange, onPatch, disabled } = props;
  const id = fid(field.id);
  const parsed = parseField(field, answers);
  const err = parsed.status === 'invalid' ? parsed : undefined;
  const n = listCount(field.id, answers, 16);
  const cols = ['expr', 'rule'];
  const key = (k: number, c: string) => `${field.id}.${k}.${c}`;
  return (
    <fieldset class="field" aria-describedby={err ? `${id}-err` : undefined}>
      <legend>
        <Md src={field.label} inline />
      </legend>
      <p class="hint">
        Opzionale: scrivi ogni passaggio di semplificazione per farlo verificare uno per uno
        rispetto all’espressione precedente (variabili: {field.vars.join(', ')}).
      </p>
      {Array.from({ length: n }, (_, k) => (
        <div class="step-chain-row" key={k}>
          <span class="mono muted" style={{ alignSelf: 'center' }}>
            #{k + 1}
          </span>
          <input
            id={k === 0 ? id : undefined}
            type="text"
            class="mono"
            size={22}
            autocomplete="off"
            autocapitalize="off"
            spellcheck={false}
            placeholder="es. (a' + b')c + ab"
            aria-label={`Espressione passaggio ${k + 1}`}
            value={answers[key(k, 'expr')] ?? ''}
            disabled={disabled}
            onInput={(e) => onChange(key(k, 'expr'), e.currentTarget.value)}
          />
          <input
            type="text"
            size={18}
            placeholder="regola (es. De Morgan)"
            aria-label={`Regola applicata al passaggio ${k + 1}`}
            value={answers[key(k, 'rule')] ?? ''}
            disabled={disabled}
            onInput={(e) => onChange(key(k, 'rule'), e.currentTarget.value)}
          />
          {n > 1 && !disabled && (
            <button
              type="button"
              class="link-btn"
              aria-label={`Elimina passaggio ${k + 1}`}
              onClick={() => removeListRow(field.id, n, k, cols, answers, onChange, onPatch)}
            >
              ✕
            </button>
          )}
        </div>
      ))}
      {parsed.status === 'ok' && parsed.value.kind === 'stepChain' && (
        <p class="preview small" aria-live="polite">
          Ultimo passaggio: <BoolView nodes={toDisplay(parsed.value.steps.at(-1)!.expr)} />
        </p>
      )}
      {!disabled && n < 12 && (
        <button
          type="button"
          class="link-btn"
          onClick={() => onChange(`${field.id}.n`, String(n + 1))}
        >
          + Aggiungi passaggio
        </button>
      )}
      <FormatError id={id} error={err?.error} />
    </fieldset>
  );
}

/** Input for any answer field. */
export function FieldInput(props: FieldProps) {
  const f = props.field;
  switch (f.kind) {
    case 'bits':
      return <TextField {...props} inputMode="numeric" placeholder={`${f.bits} bit`} />;
    case 'integer':
      return (
        <TextField
          {...props}
          inputMode={f.base === 10 ? 'text' : f.base === 16 ? 'text' : 'numeric'}
          placeholder={BASE_NAME[f.base]}
        />
      );
    case 'real':
      return <TextField {...props} inputMode="text" placeholder={PLACEHOLDER.real} />;
    case 'indexList':
      return <TextField {...props} placeholder={PLACEHOLDER.indexList} />;
    case 'boolExpr':
      return <BoolExprField {...props} field={f} />;
    case 'stepChain':
      return <StepChainField {...props} field={f} />;
    case 'ieee':
      return <IeeeField {...props} field={f} />;
    case 'truthTable':
      return <TruthTableField {...props} field={f} />;
    case 'choice':
      return <ChoiceField {...props} field={f} />;
    case 'fsmTable':
      return <FsmTableField {...props} field={f} />;
    case 'encoding':
      return <EncodingField {...props} field={f} />;
    case 'triangle':
      return <TriangleField {...props} field={f} />;
    case 'muxNet':
      return <MuxNetField {...props} field={f} />;
    case 'pla':
      return <PlaField {...props} field={f} />;
    case 'sequence': {
      const expStr = props.disabled ? props.expected?.[f.id] : undefined;
      const gotSyms = (props.answers[f.id] ?? '')
        .split(/[\s,;→>-]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const expSyms = expStr ? expStr.split(',').map((s) => s.trim()) : null;
      return (
        <TextField
          {...props}
          inputMode="text"
          placeholder={`es. ${['0', '1', '1'].map((b) => b.repeat(f.width)).join(', ')}`}
        >
          {expSyms && gotSyms.length > 0 && (
            <div class="seq-diff mono" aria-label="Confronto sequenza">
              {gotSyms.map((sym, idx) => {
                const expSym = expSyms[idx];
                const ok = expSym !== undefined && sym === expSym;
                return (
                  <span key={idx} class={`seq-chip ${ok ? 'cell-ok' : 'cell-ko'}`}>
                    {sym} {ok ? '✓' : expSym ? `✗→${expSym}` : '✗'}
                  </span>
                );
              })}
            </div>
          )}
        </TextField>
      );
    }
  }
}
