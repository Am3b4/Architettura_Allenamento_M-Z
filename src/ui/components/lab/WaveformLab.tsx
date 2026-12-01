import { useMemo, useState } from 'preact/hooks';
import { ffForbidden, ffNext } from '../../../engine/circuit';
import {
  counterSynthesis,
  counterTrace,
  registerStep,
  simulateAsyncCounter,
  type RegisterOp,
} from '../../../engine/registers';
import type { FlipFlopType } from '../../../engine/types';
import { renderWaveformSvg } from '../../../figures/waveform';

type Mode = 'ff' | 'reg' | 'cnt';

const REG_OP_LABELS: { id: RegisterOp['op']; label: string }[] = [
  { id: 'hold', label: 'Mantieni (00)' },
  { id: 'shiftRight', label: 'Scorri destra (in=1)' },
  { id: 'shiftLeft', label: 'Scorri sinistra (in=0)' },
  { id: 'arithShiftRight', label: 'Aritm. destra' },
  { id: 'rotateRight', label: 'Ruota destra' },
  { id: 'rotateLeft', label: 'Ruota sinistra' },
];

export function WaveformLab() {
  const [mode, setMode] = useState<Mode>('ff');

  // --- Flip-flop state
  const [ffType, setFfType] = useState<FlipFlopType>('JK');
  const [qInit, setQInit] = useState<0 | 1>(0);
  const [inA, setInA] = useState<(0 | 1)[]>([1, 0, 1, 1, 0, 1]);
  const [inB, setInB] = useState<(0 | 1)[]>([0, 1, 1, 0, 0, 1]);

  // --- Shift register state
  const [regInit, setRegInit] = useState('1010');
  const [regOps, setRegOps] = useState<RegisterOp['op'][]>([
    'shiftRight',
    'shiftRight',
    'rotateLeft',
    'arithShiftRight',
    'hold',
  ]);

  // --- Counter state
  const [cntKind, setCntKind] = useState<'sync' | 'async'>('async');
  const [modulus, setModulus] = useState(5);
  const [dir, setDir] = useState<'up' | 'down'>('up');

  const toggleArr = (setter: (fn: (a: (0 | 1)[]) => (0 | 1)[]) => void, idx: number) =>
    setter((prev) => prev.map((v, i) => (i === idx ? (v === 1 ? 0 : 1) : v)));

  const svg = useMemo(() => {
    if (mode === 'ff') {
      const n = inA.length;
      const qVals: (0 | 1 | 'X')[] = [qInit];
      let q: 0 | 1 = qInit;
      for (let t = 0; t < n - 1; t++) {
        const pins: Record<string, 0 | 1> =
          ffType === 'D'
            ? { D: inA[t]! }
            : ffType === 'T'
              ? { T: inA[t]! }
              : ffType === 'JK'
                ? { J: inA[t]!, K: inB[t]! }
                : { S: inA[t]!, R: inB[t]! };
        if (ffForbidden(ffType, pins)) {
          qVals.push('X');
        } else {
          q = ffNext(ffType, pins, q);
          qVals.push(q);
        }
      }
      const p1Name = ffType === 'JK' ? 'J' : ffType === 'SR' ? 'S' : ffType;
      const signals = [{ name: p1Name, values: inA }];
      if (ffType === 'JK' || ffType === 'SR') {
        signals.push({ name: ffType === 'JK' ? 'K' : 'R', values: inB });
      }
      signals.push({ name: 'Q', values: qVals as (0 | 1)[] });
      return renderWaveformSvg({
        cycles: n,
        edge: 'rising',
        caption: `Diagramma temporale Flip-Flop ${ffType}`,
        signals,
      });
    }

    if (mode === 'reg') {
      const clean = /^[01]{4}$/.test(regInit) ? regInit : '1010';
      const states = [clean];
      let cur = clean;
      for (const opId of regOps) {
        const stepOp: RegisterOp =
          opId === 'shiftRight'
            ? { op: 'shiftRight', serialIn: 1 }
            : opId === 'shiftLeft'
              ? { op: 'shiftLeft', serialIn: 0 }
              : ({ op: opId } as RegisterOp);
        cur = registerStep(cur, stepOp).next;
        states.push(cur);
      }
      const signals = [0, 1, 2, 3].map((bit) => ({
        name: `FF${bit + 1}`,
        values: states.map((s) => Number(s[bit]) as 0 | 1),
      }));
      return renderWaveformSvg({
        cycles: states.length,
        edge: 'rising',
        caption: 'Registro a 4 bit (FF1 = MSB)',
        signals,
      });
    }

    const k = Math.max(3, Math.min(10, modulus));
    const width = Math.ceil(Math.log2(k));
    if (cntKind === 'async') {
      const sim = simulateAsyncCounter({ width, direction: dir, modulus: k }, k + 2, 0);
      const transients = sim.rows
        .map((r, i) => (r.transient ? { cycle: i, label: `${r.transient}*` } : null))
        .filter((x): x is { cycle: number; label: string } => x !== null);
      const signals = Array.from({ length: width }, (_, bit) => ({
        name: `y${width - 1 - bit}`,
        values: sim.states.map((s) => Number(s[bit]) as 0 | 1),
      }));
      return renderWaveformSvg({
        cycles: sim.states.length,
        edge: 'falling',
        transients,
        caption: `Contatore asincrono MOD-${k} (${dir})`,
        signals,
      });
    }

    const sy = counterSynthesis({ width, ffType: 'D', modulus: k, direction: dir });
    const trace = counterTrace(sy.circuit, 0, k + 1);
    const binStates = trace.values.map((v) => v.toString(2).padStart(width, '0'));
    const signals = Array.from({ length: width }, (_, bit) => ({
      name: `y${width - 1 - bit}`,
      values: binStates.map((s) => Number(s[bit]) as 0 | 1),
    }));
    return renderWaveformSvg({
      cycles: binStates.length,
      edge: 'falling',
      caption: `Contatore sincrono MOD-${k} (${dir})`,
      signals,
    });
  }, [mode, ffType, qInit, inA, inB, regInit, regOps, cntKind, modulus, dir]);

  return (
    <section aria-labelledby="wave-lab-h">
      <h2 id="wave-lab-h">Diagrammi temporali interattivi</h2>
      <div class="tabs-field" role="group" aria-label="Sorgente del diagramma">
        {(
          [
            ['ff', 'Flip-Flop'],
            ['reg', 'Registro (4 bit)'],
            ['cnt', 'Contatore MOD-k'],
          ] as const
        ).map(([m, lbl]) => (
          <button
            key={m}
            type="button"
            class={`btn small${mode === m ? ' primary' : ''}`}
            onClick={() => setMode(m)}
          >
            {lbl}
          </button>
        ))}
      </div>

      {mode === 'ff' && (
        <div class="lab-inputs">
          <label>
            <span>Tipo FF</span>
            <select
              value={ffType}
              onChange={(e) => setFfType(e.currentTarget.value as FlipFlopType)}
            >
              {(['D', 'T', 'JK', 'SR'] as const).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Q iniziale (t0)</span>
            <select
              value={qInit}
              onChange={(e) => setQInit(Number(e.currentTarget.value) as 0 | 1)}
            >
              <option value={0}>0</option>
              <option value={1}>1</option>
            </select>
          </label>
          <div>
            <span class="muted">
              {ffType === 'JK' ? 'J' : ffType === 'SR' ? 'S' : ffType} (t0…t5):{' '}
            </span>
            {inA.map((v, i) => (
              <button
                key={i}
                type="button"
                class="btn small mono"
                onClick={() => toggleArr(setInA, i)}
              >
                {v}
              </button>
            ))}
          </div>
          {(ffType === 'JK' || ffType === 'SR') && (
            <div>
              <span class="muted">{ffType === 'JK' ? 'K' : 'R'} (t0…t5): </span>
              {inB.map((v, i) => (
                <button
                  key={i}
                  type="button"
                  class="btn small mono"
                  onClick={() => toggleArr(setInB, i)}
                >
                  {v}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'reg' && (
        <div class="lab-inputs">
          <label>
            <span>Stato iniziale (4 bit)</span>
            <input
              type="text"
              class="mono"
              size={6}
              maxLength={4}
              value={regInit}
              onInput={(e) => setRegInit(e.currentTarget.value)}
            />
          </label>
          {regOps.map((op, idx) => (
            <label key={idx}>
              <span>Clock {idx + 1}</span>
              <select
                value={op}
                onChange={(e) =>
                  setRegOps((xs) =>
                    xs.map((x, j) => (j === idx ? (e.currentTarget.value as RegisterOp['op']) : x)),
                  )
                }
              >
                {REG_OP_LABELS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

      {mode === 'cnt' && (
        <div class="lab-inputs">
          <label>
            <span>Tipo</span>
            <select
              value={cntKind}
              onChange={(e) => setCntKind(e.currentTarget.value === 'sync' ? 'sync' : 'async')}
            >
              <option value="async">Asincrono (con glitch di reset)</option>
              <option value="sync">Sincrono</option>
            </select>
          </label>
          <label>
            <span>Modulo (k)</span>
            <select value={modulus} onChange={(e) => setModulus(Number(e.currentTarget.value))}>
              {[3, 5, 6, 7, 9, 10].map((k) => (
                <option key={k} value={k}>
                  MOD-{k}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Verso</span>
            <select
              value={dir}
              onChange={(e) => setDir(e.currentTarget.value === 'down' ? 'down' : 'up')}
            >
              <option value="up">Crescente (up)</option>
              <option value="down">Decrescente (down)</option>
            </select>
          </label>
        </div>
      )}

      <figure class="figure">
        <div class="figure-frame">
          <div class="figure-inner" dangerouslySetInnerHTML={{ __html: svg }} />
        </div>
        {mode === 'cnt' && cntKind === 'async' && (
          <figcaption class="hint">
            I blocchi contrassegnati con <code>*</code> evidenziano lo stato transitorio istantaneo
            che attiva il reset asincrono sul fronte di discesa.
          </figcaption>
        )}
      </figure>
    </section>
  );
}
