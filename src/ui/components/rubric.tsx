// "Criteri di valutazione" (UAC-RUB-1) and the self-assessment checklist (UAC-COR-6/8).

import { useEffect, useState } from 'preact/hooks';
import type { ResolvedItem, ResolvedPart } from '../../engine/grading';
import { topicHref, topicLabel } from '../topics-ui';

function OccurrenceInput(props: { value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(props.value));
  useEffect(() => {
    setText(String(props.value));
  }, [props.value]);
  return (
    <input
      type="number"
      min={1}
      max={20}
      value={text}
      onInput={(e) => {
        const raw = e.currentTarget.value;
        setText(raw);
        const n = Number(raw);
        if (raw.trim() !== '' && Number.isFinite(n) && n >= 1) {
          props.onChange(Math.min(20, Math.round(n)));
        }
      }}
      onBlur={() => {
        const n = Math.min(20, Math.max(1, Math.round(Number(text) || 1)));
        setText(String(n));
        props.onChange(n);
      }}
    />
  );
}

export function fmtPts(x: number): string {
  return x.toLocaleString('it-IT', { maximumFractionDigits: 2 });
}

function penaltyText(i: ResolvedItem): string {
  let s = `−${fmtPts(i.penalty)} pt`;
  if (i.perOccurrence) s += ' cad.';
  if (i.max !== Infinity) s += ` (max −${fmtPts(i.max)})`;
  return s;
}

function TheoryLink(props: { id: string; onOpen?: (topic: string) => void }) {
  return (
    <a
      class="theory-link"
      href={topicHref(props.id)}
      onClick={
        props.onOpen
          ? (e) => {
              e.preventDefault();
              props.onOpen!(props.id);
            }
          : undefined
      }
    >
      Teoria: {topicLabel(props.id)}
    </a>
  );
}

export function RubricPanel(props: {
  parts: { label: string; resolved: ResolvedPart }[];
  onOpenTheory?: (topic: string) => void;
}) {
  return (
    <section class="rubric" aria-label="Criteri di valutazione">
      <p class="notice">
        Penalità <strong>stimate</strong> dal progetto: la docente non ha pubblicato criteri
        ufficiali.
      </p>
      {props.parts.map(({ label, resolved }) => (
        <div class="rubric-part" key={resolved.id}>
          <h3>
            {label} — {resolved.label} <span class="muted">({fmtPts(resolved.max)} pt)</span>
          </h3>
          <ul>
            {resolved.items.map((i) => (
              <li key={i.id}>
                {i.label}: <strong>{penaltyText(i)}</strong> <span class="badge">stima</span>{' '}
                <TheoryLink id={i.theory} onOpen={props.onOpenTheory} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export interface SelfState {
  /** Ticked items → occurrences. */
  errors: Record<string, number>;
  resultOnly: boolean;
  /** Self-assessed part not attempted: 0 points. */
  notDone?: boolean;
}

export function SelfCheck(props: {
  items: ResolvedItem[];
  showResultOnly: boolean;
  /** Offer "parte non svolta" (self-assessed parts). */
  showNotDone?: boolean;
  value: SelfState;
  onChange: (v: SelfState) => void;
  onOpenTheory?: (topic: string) => void;
}) {
  const { value, onChange } = props;
  const set = (id: string, n: number) => {
    const errors = { ...value.errors };
    if (n > 0) errors[id] = n;
    else delete errors[id];
    onChange({ ...value, errors });
  };
  if (!props.items.length && !props.showResultOnly && !props.showNotDone) return null;
  return (
    <fieldset class="selfcheck">
      <legend>Autovalutazione: spunta gli errori che hai commesso</legend>
      {props.showNotDone && (
        <div class="self-item">
          <label>
            <input
              type="checkbox"
              checked={!!value.notDone}
              onChange={(e) => onChange({ ...value, notDone: e.currentTarget.checked })}
            />{' '}
            Non ho svolto questa parte (0 punti)
          </label>
        </div>
      )}
      {!value.notDone &&
        props.items.map((i) => {
          const n = value.errors[i.id] ?? 0;
          return (
            <div class="self-item" key={i.id}>
              <label>
                <input
                  type="checkbox"
                  checked={n > 0}
                  onChange={(e) => set(i.id, e.currentTarget.checked ? 1 : 0)}
                />{' '}
                {i.label} <span class="muted">({penaltyText(i)})</span>
              </label>
              {i.perOccurrence && n > 0 && (
                <label class="count">
                  quante volte? <OccurrenceInput value={n} onChange={(v) => set(i.id, v)} />
                </label>
              )}{' '}
              <TheoryLink id={i.theory} onOpen={props.onOpenTheory} />
            </div>
          );
        })}
      {props.showResultOnly && !value.notDone && (
        <div class="self-item">
          <label>
            <input
              type="checkbox"
              checked={value.resultOnly}
              onChange={(e) => onChange({ ...value, resultOnly: e.currentTarget.checked })}
            />{' '}
            Ho scritto solo il risultato, senza i passaggi (massimo 50% della parte)
          </label>
        </div>
      )}
    </fieldset>
  );
}
