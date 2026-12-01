// Answer inputs (PRD F4, UAC-COR-1/2): numbers, IEEE half, Boolean expressions with
// preview, truth table grid, index lists, closed choices. Values live in the exercise
// Answers record (see src/engine/exercise.ts); format errors are shown live and are
// never counted as mistakes.

import { fsmRowCount, listCount, parseField, stateNamesOf } from '../../engine/answers';
import { parseBool, toDisplay } from '../../engine/bool';
import type { AnswerField, Answers } from '../../engine/exercise';
import { FigureView } from './FigureView';
import { BoolView, Md } from './Md';

export interface FieldProps<F extends AnswerField = AnswerField> {
  field: F;
  answers: Answers;
  onChange: (key: string, value: string) => void;
  disabled?: boolean;
  /** After correction: whether the field was right. */
  verdict?: boolean;
}

const fid = (id: string) => `fld-${id.replace(/[^A-Za-z0-9_-]/g, '_')}`;

function Verdict(props: { verdict?: boolean }) {
  if (props.verdict === undefined) return null;
  return props.verdict ? (
    <span class="verdict ok" aria-label="corretto">
      ✓
    </span>
  ) : (
    <span class="verdict ko" aria-label="errato">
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
  props: FieldProps & { inputMode?: 'text' | 'numeric' | 'decimal'; placeholder?: string },
) {
  const { field, answers, onChange, disabled } = props;
  const id = fid(field.id);
  const err = errorOf(field, answers);
  return (
    <div class="field">
      <label for={id}>
        <Md src={field.label} inline />
      </label>
      <div class="field-row">
        <input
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
    </div>
  );
}

function BoolExprField(props: FieldProps<Extract<AnswerField, { kind: 'boolExpr' }>>) {
  const { field, answers } = props;
  const id = fid(field.id);
  const text = answers[field.id] ?? '';
  const parsed = text.trim() ? parseBool(text) : null;
  const err = errorOf(field, answers);
  const pos = err?.position;
  return (
    <div class="field">
      <TextField {...props} placeholder={PLACEHOLDER.boolExpr} />
      {parsed?.ok && !err && (
        <p class="preview" aria-live="polite">
          Anteprima: <BoolView nodes={toDisplay(parsed.value)} />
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
    </div>
  );
}

function IeeeField(props: FieldProps<Extract<AnswerField, { kind: 'ieee' }>>) {
  const { field, answers, onChange, disabled } = props;
  const id = fid(field.id);
  const err = errorOf(field, answers);
  const sub = (key: string, label: string, size: number, placeholder: string) => (
    <label class="ieee-part">
      <span>{label}</span>
      <input
        type="text"
        class="mono"
        size={size}
        autocomplete="off"
        spellcheck={false}
        inputMode="numeric"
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
        {sub('sign', 'Segno', 2, '1 bit')}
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
  const { field, answers, onChange, disabled } = props;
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
  const onKey = (out: string, row: number) => (e: KeyboardEvent) => {
    const k = e.key;
    let c: string | null = null;
    if (k === '0' || k === '1') c = k;
    else if (field.allowDc && (k === '-' || k === 'x' || k === 'X')) c = '-';
    else if (k === 'Backspace' || k === 'Delete') c = ' ';
    const move = (dr: number) => {
      const next = document.getElementById(`${id}-${out}-${row + dr}`);
      next?.focus();
    };
    if (c !== null) {
      e.preventDefault();
      set(out, row, c);
      if (c !== ' ') move(1);
    } else if (k === 'ArrowDown') {
      e.preventDefault();
      move(1);
    } else if (k === 'ArrowUp') {
      e.preventDefault();
      move(-1);
    }
  };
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
                  return (
                    <td key={o} class="tt-out">
                      <button
                        type="button"
                        id={`${id}-${o}-${r}`}
                        class="tt-cell mono"
                        disabled={disabled}
                        aria-label={`${o}, riga ${r}: ${c === ' ' ? 'vuoto' : c === '-' ? 'don’t care' : c}`}
                        onClick={() => set(o, r, cycle[(cycle.indexOf(c) + 1) % cycle.length]!)}
                        onKeyDown={onKey(o, r)}
                      >
                        {c === '-' ? '–' : c}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <FormatError
        id={id}
        error={err && !err.error.startsWith('Tavola incompleta') ? err.error : undefined}
      />
      {err?.error.startsWith('Tavola incompleta') && <p class="hint">{err.error}</p>}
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
      {field.options.map((o) => (
        <label key={o.value} class="choice-opt">
          <input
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
  const { field, answers, onChange, disabled } = props;
  const id = fid(field.id);
  const err = errorOf(field, answers);
  const parsed = parseField(field, answers);
  const n = fsmRowCount(field.id, answers);
  const model = answers[`${field.id}.model`] ?? '';
  const cols = ['name', 'out', ...field.inputs];
  const key = (k: number, c: string) => `${field.id}.${k}.${c}`;
  const setN = (v: number) => onChange(`${field.id}.n`, String(v));
  const removeRow = (k: number) => {
    for (let j = k; j < n - 1; j++)
      for (const c of cols) onChange(key(j, c), answers[key(j + 1, c)] ?? '');
    for (const c of cols) onChange(key(n - 1, c), '');
    setN(Math.max(1, n - 1));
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
              type="radio"
              name={`${id}-model`}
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
                <span class="sr-only">Azioni</span>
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
      {parsed.status === 'ok' && parsed.value.kind === 'fsm' && (
        <details class="fsm-preview">
          <summary>Anteprima del diagramma</summary>
          <FigureView figure={{ kind: 'fsm', fsm: parsed.value.fsm, caption: 'Il tuo automa' }} />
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
          {states.map((s) => (
            <label key={s} class="ieee-part">
              <span class="mono">{s}</span>
              <input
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
  const { field, answers, onChange, disabled } = props;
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
  return (
    <fieldset class="field">
      <legend>
        <Md src={field.label} inline /> <Verdict verdict={props.verdict} />
      </legend>
      <p class="hint">
        Clic su una cella per scegliere <kbd>X</kbd> (distinguibili) o <kbd>=</kbd> (equivalenti);
        da tastiera <kbd>x</kbd>, <kbd>=</kbd>, <kbd>Backspace</kbd>.
      </p>
      <div class="scroll-x">
        <table class="tt triangle">
          <tbody>
            {states.slice(1).map((b, i) => (
              <tr key={b}>
                <th scope="row" class="mono">
                  {b}
                </th>
                {states.slice(0, i + 1).map((a) => {
                  const v = (answers[k(a, b)] ?? '').toLowerCase();
                  const label = v === 'x' ? 'distinguibili' : v === '=' ? 'equivalenti' : 'vuoto';
                  return (
                    <td key={a}>
                      <button
                        type="button"
                        class="tt-cell mono"
                        disabled={disabled}
                        aria-label={`Coppia ${a}, ${b}: ${label}`}
                        onClick={() =>
                          onChange(
                            k(a, b),
                            TRI_CYCLE[(TRI_CYCLE.indexOf(v) + 1) % TRI_CYCLE.length]!,
                          )
                        }
                        onKeyDown={(e) => {
                          const c = keyOf(e);
                          if (c !== null) {
                            e.preventDefault();
                            onChange(k(a, b), c);
                          }
                        }}
                      >
                        {v === 'x' ? 'X' : v}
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
      <FormatError
        id={id}
        error={err && !err.error.startsWith('Tabella incompleta') ? err.error : undefined}
      />
      {err?.error.startsWith('Tabella incompleta') && <p class="hint">{err.error}</p>}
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
) {
  for (let j = k; j < n - 1; j++)
    for (const c of cols) onChange(`${id}.${j}.${c}`, answers[`${id}.${j + 1}.${c}`] ?? '');
  for (const c of cols) onChange(`${id}.${n - 1}.${c}`, '');
  onChange(`${id}.n`, String(Math.max(1, n - 1)));
}

/** Network of multiplexers: selectors and data inputs of each MUX (the last is the output). */
function MuxNetField(props: FieldProps<Extract<AnswerField, { kind: 'muxNet' }>>) {
  const { field, answers, onChange, disabled } = props;
  const id = fid(field.id);
  const err = errorOf(field, answers);
  const fixed = field.select;
  const n = fixed ? 1 : listCount(field.id, answers, field.maxMux);
  const size = 1 << field.selectWidth;
  const cols = ['sel', ...Array.from({ length: size }, (_, i) => `d${i}`)];
  const key = (k: number, c: string) => `${field.id}.${k}.${c}`;
  const text = (k: number, c: string, label: string, size: number, placeholder = '') => (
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
                {text(k, 'sel', `Selettori di M${k + 1}`, 8, field.selectWidth > 1 ? 'a, b' : 'a')}
              </label>
            )}
            {Array.from({ length: size }, (_, i) => (
              <label class="ieee-part" key={i}>
                <span class="mono">d{i}</span>
                {text(k, `d${i}`, `M${k + 1}, dato d${i}`, 4)}
              </label>
            ))}
            {!fixed && n > 1 && !disabled && (
              <button
                type="button"
                class="link-btn"
                aria-label={`Elimina M${k + 1}`}
                onClick={() => removeListRow(field.id, n, k, cols, answers, onChange)}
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
  const { field, answers, onChange, disabled } = props;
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
                <span class="sr-only">Azioni</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: n }, (_, k) => (
              <tr key={k}>
                <td class="muted">P{k + 1}</td>
                <td>
                  <input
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
                      onClick={() => removeListRow(field.id, n, k, cols, answers, onChange)}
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
    case 'sequence':
      return (
        <TextField
          {...props}
          inputMode="text"
          placeholder={`es. ${['0', '1', '1'].map((b) => b.repeat(f.width)).join(', ')}`}
        />
      );
  }
}
