// Answer inputs (PRD F4, UAC-COR-1/2): numbers, IEEE half, Boolean expressions with
// preview, truth table grid, index lists, closed choices. Values live in the exercise
// Answers record (see src/engine/exercise.ts); format errors are shown live and are
// never counted as mistakes.

import { parseField } from '../../engine/answers';
import { parseBool, toDisplay } from '../../engine/bool';
import type { AnswerField, Answers } from '../../engine/exercise';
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
