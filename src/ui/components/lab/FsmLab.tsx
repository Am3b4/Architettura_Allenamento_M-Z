import { useMemo, useState } from 'preact/hooks';
import { parseSequence } from '../../../engine/answers';
import { simulateFsm } from '../../../engine/fsm';
import type { Fsm, MealyFsm, MooreFsm } from '../../../engine/types';
import { renderFsmSvg } from '../../../figures/fsm';

interface Preset {
  id: string;
  label: string;
  seq: string;
  fsm: Fsm;
}

const PRESETS: Preset[] = [
  {
    id: 'mealy-101',
    label: 'Riconoscitore 101 con sovrapposizioni (Mealy)',
    seq: '1, 0, 1, 0, 1, 1, 0, 1',
    fsm: {
      kind: 'mealy',
      states: ['A', 'B', 'C'],
      inputs: ['0', '1'],
      initial: 'A',
      next: {
        A: { '0': 'A', '1': 'B' },
        B: { '0': 'C', '1': 'B' },
        C: { '0': 'A', '1': 'B' },
      },
      output: {
        A: { '0': '0', '1': '0' },
        B: { '0': '0', '1': '0' },
        C: { '0': '0', '1': '1' },
      },
    } satisfies MealyFsm,
  },
  {
    id: 'moore-par',
    label: 'Parità degli 1 ricevuti (Moore)',
    seq: '1, 1, 0, 1, 0, 0, 1',
    fsm: {
      kind: 'moore',
      states: ['PARI', 'DISPARI'],
      inputs: ['0', '1'],
      initial: 'PARI',
      next: {
        PARI: { '0': 'PARI', '1': 'DISPARI' },
        DISPARI: { '0': 'DISPARI', '1': 'PARI' },
      },
      output: { PARI: '0', DISPARI: '1' },
    } satisfies MooreFsm,
  },
  {
    id: 'moore-11',
    label: 'Due 1 consecutivi (Moore, 4 stati test)',
    seq: '0, 1, 1, 1, 0, 1, 1',
    fsm: {
      kind: 'moore',
      states: ['S0', 'S1', 'S2'],
      inputs: ['0', '1'],
      initial: 'S0',
      next: {
        S0: { '0': 'S0', '1': 'S1' },
        S1: { '0': 'S0', '1': 'S2' },
        S2: { '0': 'S0', '1': 'S2' },
      },
      output: { S0: '0', S1: '0', S2: '1' },
    } satisfies MooreFsm,
  },
];

export function FsmLab() {
  const [presetId, setPresetId] = useState(PRESETS[0]!.id);
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;
  const [seqText, setSeqText] = useState(preset.seq);
  const [step, setStep] = useState(0);

  const width = preset.fsm.inputs[0]?.length ?? 1;
  const parsedSeq = useMemo(() => parseSequence(seqText, width), [seqText, width]);

  const trace = useMemo(() => {
    if (!parsedSeq.ok) return null;
    const validInputs = new Set(preset.fsm.inputs);
    if (parsedSeq.value.some((s) => !validInputs.has(s))) return null;
    return simulateFsm(preset.fsm, preset.fsm.initial ?? preset.fsm.states[0]!, parsedSeq.value);
  }, [preset.fsm, parsedSeq]);

  const maxStep = trace ? trace.states.length - 1 : 0;
  const curStep = Math.max(0, Math.min(step, maxStep));
  const activeState = trace?.states[curStep] ?? preset.fsm.initial;
  const activeEdge =
    trace && curStep > 0
      ? { from: trace.states[curStep - 1]!, to: trace.states[curStep]! }
      : undefined;

  const svg = useMemo(
    () => renderFsmSvg(preset.fsm, { activeState, ...(activeEdge ? { activeEdge } : {}) }),
    [preset.fsm, activeState, activeEdge],
  );

  return (
    <div class="lab-panel">
      <h2>Simulatore passo-passo di automi (Mealy / Moore)</h2>
      <p class="hint">
        Scegli un automa, inserisci la sequenza di ingressi e avanza passo per passo per osservare
        stato attivo, archi e uscite.
      </p>

      <div class="lab-inputs">
        <label>
          Automa
          <select
            value={preset.id}
            onChange={(e) => {
              const next = PRESETS.find((p) => p.id === e.currentTarget.value) ?? PRESETS[0]!;
              setPresetId(next.id);
              setSeqText(next.seq);
              setStep(0);
            }}
          >
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sequenza ingressi ({width} bit ciascuno)
          <input
            type="text"
            class="mono"
            value={seqText}
            onInput={(e) => {
              setSeqText(e.currentTarget.value);
              setStep(0);
            }}
          />
          {!parsedSeq.ok && <span class="field-error">{parsedSeq.error}</span>}
        </label>
      </div>

      <div class="toolbar">
        <button type="button" class="btn small" disabled={curStep === 0} onClick={() => setStep(0)}>
          Reset (t=0)
        </button>
        <button
          type="button"
          class="btn small"
          disabled={curStep === 0}
          onClick={() => setStep(Math.max(0, curStep - 1))}
        >
          ← Precedente
        </button>
        <button
          type="button"
          class="btn small primary"
          disabled={!trace || curStep >= maxStep}
          onClick={() => setStep(Math.min(maxStep, curStep + 1))}
        >
          Successivo →
        </button>
        <span class="mono small">
          Passo t = {curStep} / {maxStep} · Stato corrente: <strong>{activeState}</strong>
        </span>
      </div>

      <div class="figure">
        <div class="figure-frame">
          <div class="figure-inner" dangerouslySetInnerHTML={{ __html: svg }} />
        </div>
      </div>

      {trace && parsedSeq.ok && (
        <div class="scroll-x">
          <table class="history">
            <thead>
              <tr>
                <th scope="col">t</th>
                <th scope="col">Stato prima</th>
                <th scope="col">Ingresso</th>
                <th scope="col">Stato dopo</th>
                <th scope="col">Uscita</th>
              </tr>
            </thead>
            <tbody>
              {parsedSeq.value.map((inp, i) => (
                <tr key={i} class={i + 1 === curStep ? 'fsm-row-active' : undefined}>
                  <td class="mono">{i + 1}</td>
                  <td class="mono">{trace.states[i]}</td>
                  <td class="mono">{inp}</td>
                  <td class="mono">{trace.states[i + 1]}</td>
                  <td class="mono">
                    {preset.fsm.kind === 'mealy' ? trace.outputs[i] : trace.outputs[i + 1]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
