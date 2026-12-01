import { useState } from 'preact/hooks';
import type { Figure } from '../../../engine/types';
import { FigureView } from '../FigureView';

const PRESETS: { id: string; title: string; desc: string; figure: Figure }[] = [
  {
    id: 'comb-mux',
    title: 'Rete con MUX 4-a-1 + AND',
    desc: 'Simulazione in tempo reale di ingressi, selettori MUX e porta finale.',
    figure: {
      kind: 'netlist',
      caption: 'f = MUX(a,b; 0, c, c′, 1) + a′c',
      netlist: {
        inputs: ['a', 'b', 'c'],
        outputs: ['f'],
        components: [
          { kind: 'gate', id: 'nc', type: 'not', inputs: ['c'], output: 'cn' },
          { kind: 'gate', id: 'na', type: 'not', inputs: ['a'], output: 'an' },
          { kind: 'mux', id: 'M1', select: ['a', 'b'], data: ['0', 'c', 'cn', '1'], output: 'Y' },
          { kind: 'gate', id: 'g1', type: 'and', inputs: ['an', 'c'], output: 'Z' },
          { kind: 'gate', id: 'g2', type: 'or', inputs: ['Y', 'Z'], output: 'f' },
        ],
      },
    },
  },
  {
    id: 'seq-t-d',
    title: 'Sequenziale con FF T e FF D (esempio E3)',
    desc: 'Usa i bottoni degli ingressi e premi «Colpo di clock» per osservare l’evoluzione di y1, y0 e z.',
    figure: {
      kind: 'netlist',
      caption: 'T1 = A ⊕ y0 · D0 = y1′ · z = A · y1',
      netlist: {
        inputs: ['A'],
        outputs: ['z'],
        components: [
          { kind: 'gate', id: 'gT', type: 'xor', inputs: ['A', 'y0'], output: 't1' },
          { kind: 'gate', id: 'ny', type: 'not', inputs: ['y1'], output: 'd0' },
          { kind: 'gate', id: 'gz', type: 'and', inputs: ['A', 'y1'], output: 'z' },
          { kind: 'ff', id: 'FF1', type: 'T', inputs: { T: 't1' }, q: 'y1', init: 'reset' },
          { kind: 'ff', id: 'FF0', type: 'D', inputs: { D: 'd0' }, q: 'y0', init: 'reset' },
        ],
      },
    },
  },
  {
    id: 'pla-2out',
    title: 'PLA combinatoria a 2 uscite',
    desc: 'Piani AND/OR condivisi su 3 ingressi.',
    figure: {
      kind: 'netlist',
      caption: 'PLA 3 ingressi → 2 uscite (Y, Z)',
      netlist: {
        inputs: ['a', 'b', 'c'],
        outputs: ['Y', 'Z'],
        components: [
          {
            kind: 'pla',
            id: 'PLA1',
            inputs: ['a', 'b', 'c'],
            outputs: ['Y', 'Z'],
            andPlane: ['11-', '0-1', '-00'],
            orPlane: [
              [0, 1],
              [1, 2],
            ],
          },
        ],
      },
    },
  },
];

export function CircuitLab() {
  const [presetId, setPresetId] = useState(PRESETS[0]!.id);
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;

  return (
    <section aria-labelledby="circuit-lab-h">
      <h2 id="circuit-lab-h">Simulazione live su schemi SVG</h2>
      <p class="hint">
        Seleziona un circuito, attiva «Simula circuito» sotto la figura e clicca sugli ingressi (o
        sul clock nei circuiti sequenziali) per vedere propagarsi i segnali <code>0</code> e{' '}
        <code>1</code> lungo i fili.
      </p>
      <div class="tabs-field" role="group" aria-label="Scegli circuito">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            class={`btn small${p.id === preset.id ? ' primary' : ''}`}
            onClick={() => setPresetId(p.id)}
          >
            {p.title}
          </button>
        ))}
      </div>
      <p>{preset.desc}</p>
      <FigureView key={preset.id} figure={preset.figure} interactive defaultSimulate />
    </section>
  );
}
