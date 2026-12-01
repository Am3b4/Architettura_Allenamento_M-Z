import { BoolLab } from '../components/lab/BoolLab';
import { CircuitLab } from '../components/lab/CircuitLab';
import { FsmLab } from '../components/lab/FsmLab';
import { IeeeLab } from '../components/lab/IeeeLab';
import { KmapLab } from '../components/lab/KmapLab';
import { NumLab } from '../components/lab/NumLab';
import { WaveformLab } from '../components/lab/WaveformLab';
import { href } from '../router';

type Tab = 'ieee' | 'kmap' | 'bool' | 'num' | 'fsm' | 'wave' | 'circuit';

const TABS: { id: Tab; label: string }[] = [
  { id: 'ieee', label: 'IEEE 754 Half' },
  { id: 'kmap', label: 'Mappa di Karnaugh' },
  { id: 'bool', label: 'Analizzatore Boole' },
  { id: 'num', label: 'Basi, Ca2 & Codici' },
  { id: 'fsm', label: 'Simulatore Automi' },
  { id: 'wave', label: 'Diagrammi temporali' },
  { id: 'circuit', label: 'Circuiti live' },
];

export function Lab(props: { params: string[] }) {
  const raw = props.params[0];
  const tab: Tab = TABS.some((t) => t.id === raw) ? (raw as Tab) : 'ieee';
  return (
    <>
      <h1>Laboratorio interattivo</h1>
      <p class="lead">
        Strumenti visivi collegati ai motori di calcolo per sperimentare passo dopo passo.
      </p>
      <nav class="exam-tabs" aria-label="Strumenti del laboratorio">
        {TABS.map((t) => (
          <a
            key={t.id}
            href={href('laboratorio', t.id)}
            class={`btn${tab === t.id ? ' primary' : ''}`}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            {t.label}
          </a>
        ))}
      </nav>
      {tab === 'ieee' && <IeeeLab />}
      {tab === 'kmap' && <KmapLab />}
      {tab === 'bool' && <BoolLab />}
      {tab === 'num' && <NumLab />}
      {tab === 'fsm' && <FsmLab />}
      {tab === 'wave' && <WaveformLab />}
      {tab === 'circuit' && <CircuitLab />}
    </>
  );
}
