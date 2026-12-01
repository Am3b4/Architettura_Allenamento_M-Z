import { useEffect, useRef, useState } from 'preact/hooks';
import { href } from '../router';

type Tab = 'ff' | 'bool' | 'num' | 'reg';

const TABS: { id: Tab; label: string }[] = [
  { id: 'ff', label: 'Flip-Flop' },
  { id: 'bool', label: 'Algebra di Boole' },
  { id: 'num', label: 'IEEE 754 & Ca2' },
  { id: 'reg', label: 'Registri & MSI' },
];

/** Formulario rapido (Bigino) accessibile fuori dalla simulazione attiva. */
export function FormulaDialog(props: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>('ff');

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.open && !d.open) d.showModal();
    if (!props.open && d.open) d.close();
  }, [props.open]);

  const go = (to: string) => {
    props.onClose();
    window.location.hash = to;
  };

  return (
    <dialog
      ref={ref}
      class="drawer"
      aria-label="Formulario rapido"
      onClose={props.onClose}
      onClick={(e) => {
        if (e.target === ref.current) props.onClose();
      }}
    >
      <div class="drawer-head">
        <strong>Formulario rapido</strong>
        <nav class="drawer-tabs" aria-label="Sezioni del formulario">
          {TABS.map((t) => (
            <button
              type="button"
              key={t.id}
              aria-current={tab === t.id ? 'true' : undefined}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <span class="spacer" />
        <button type="button" class="btn" onClick={props.onClose}>
          Chiudi
        </button>
      </div>
      <div class="drawer-body">
        {tab === 'ff' && (
          <section class="formula-sec">
            <h3>Equazioni caratteristiche (per E3 — Analisi)</h3>
            <ul>
              <li>
                <strong>D</strong>: <code>y+ = D</code>
              </li>
              <li>
                <strong>T</strong>: <code>y+ = T ⊕ y</code> (0: mantiene, 1: commuta)
              </li>
              <li>
                <strong>JK</strong>: <code>y+ = J·y' + K'·y</code> (00: mantieni, 01: reset 0, 10:
                set 1, 11: commuta)
              </li>
              <li>
                <strong>SR</strong>: <code>y+ = S + R'·y</code> (11 vietato, <code>S·R = 0</code>)
              </li>
            </ul>
            <h3>Tabelle di eccitazione (per E1 — Sintesi)</h3>
            <div class="scroll-x">
              <table class="tt mono">
                <thead>
                  <tr>
                    <th>y → y+</th>
                    <th>D</th>
                    <th>T</th>
                    <th>J K</th>
                    <th>S R</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>0 → 0</td>
                    <td>0</td>
                    <td>0</td>
                    <td>0 –</td>
                    <td>0 –</td>
                  </tr>
                  <tr>
                    <td>0 → 1</td>
                    <td>1</td>
                    <td>1</td>
                    <td>1 –</td>
                    <td>1 0</td>
                  </tr>
                  <tr>
                    <td>1 → 0</td>
                    <td>0</td>
                    <td>1</td>
                    <td>– 1</td>
                    <td>0 1</td>
                  </tr>
                  <tr>
                    <td>1 → 1</td>
                    <td>1</td>
                    <td>0</td>
                    <td>– 0</td>
                    <td>– 0</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="hint">
              Approfondisci:{' '}
              <a
                href={href('teoria', 'ff', 'eccitazione')}
                onClick={(e) => {
                  e.preventDefault();
                  go(href('teoria', 'ff', 'eccitazione'));
                }}
              >
                Scheda Flip-Flop
              </a>{' '}
              ·{' '}
              <a
                href={href('teoria', 'guida.e1')}
                onClick={(e) => {
                  e.preventDefault();
                  go(href('teoria', 'guida.e1'));
                }}
              >
                Guida E1
              </a>
            </p>
          </section>
        )}
        {tab === 'bool' && (
          <section class="formula-sec">
            <h3>Leggi principali</h3>
            <ul>
              <li>
                <strong>De Morgan</strong>: <code>(x + y)' = x'·y'</code> ·{' '}
                <code>(x·y)' = x' + y'</code>
              </li>
              <li>
                <strong>Assorbimento</strong>: <code>x + x·y = x</code> ·{' '}
                <code>x + x'·y = x + y</code>
              </li>
              <li>
                <strong>Adiacenza</strong>: <code>x·y + x·y' = x</code> ·{' '}
                <code>(x + y)(x + y') = x</code>
              </li>
              <li>
                <strong>Consenso</strong>: <code>x·y + x'·z + y·z = x·y + x'·z</code>
              </li>
            </ul>
            <h3>Porte universali</h3>
            <ul>
              <li>
                <code>x' = NAND(x, x) = NOR(x, x)</code>
              </li>
              <li>
                <strong>SOP → NAND</strong>: doppia negazione su SOP <code>(P1 + P2)'</code> diventa{' '}
                <code>NAND(NAND(…), NAND(…))</code>.
              </li>
              <li>
                <strong>POS → NOR</strong>: doppia negazione su POS <code>(S1 · S2)'</code> diventa{' '}
                <code>NOR(NOR(…), NOR(…))</code>.
              </li>
            </ul>
            <p class="hint">
              Approfondisci:{' '}
              <a
                href={href('teoria', 'bool.alg', 'teoremi')}
                onClick={(e) => {
                  e.preventDefault();
                  go(href('teoria', 'bool.alg', 'teoremi'));
                }}
              >
                Teoremi di Boole
              </a>{' '}
              ·{' '}
              <a
                href={href('teoria', 'guida.e6')}
                onClick={(e) => {
                  e.preventDefault();
                  go(href('teoria', 'guida.e6'));
                }}
              >
                Guida E6
              </a>
            </p>
          </section>
        )}
        {tab === 'num' && (
          <section class="formula-sec">
            <h3>IEEE 754 half-precision (16 bit)</h3>
            <ul>
              <li>
                Campi: <strong>1 bit S</strong> | <strong>5 bit exp</strong> (bias = 15,{' '}
                <code>E = exp − 15</code>) | <strong>10 bit M</strong> (bit nascosto{' '}
                <code>1,M</code>).
              </li>
              <li>
                Speciali: <code>exp=0, M=0</code> → ±0; <code>exp=0, M≠0</code> → denorm{' '}
                <code>0,M×2^-14</code>; <code>exp=31, M=0</code> → ±∞; <code>exp=31, M≠0</code> →
                NaN.
              </li>
              <li>
                <strong>RNE</strong> (bit 11°=G, 12°=R, poi OR=S): se <code>G=0</code> tronca; se{' '}
                <code>G=1 e (R|S)=1</code> arrotonda su; se <code>G=1, R=0, S=0</code> arrotonda su
                solo se <code>LSB=1</code>.
              </li>
            </ul>
            <h3>Complemento a 2 su n bit</h3>
            <ul>
              <li>
                Intervallo: <code>[-2^(n-1), 2^(n-1) - 1]</code> (es. 6 bit: <code>[-32, +31]</code>
                , 8 bit: <code>[-128, +127]</code>).
              </li>
              <li>
                <strong>Overflow</strong>: <code>c_in(MSB) ⊕ c_out(MSB)</code> (due addendi dello
                stesso segno che producono segno opposto).
              </li>
            </ul>
            <p class="hint">
              Approfondisci:{' '}
              <a
                href={href('teoria', 'guida.e5')}
                onClick={(e) => {
                  e.preventDefault();
                  go(href('teoria', 'guida.e5'));
                }}
              >
                Guida E5
              </a>{' '}
              ·{' '}
              <a
                href={href('teoria', 'guida.ca2')}
                onClick={(e) => {
                  e.preventDefault();
                  go(href('teoria', 'guida.ca2'));
                }}
              >
                Guida E6-bis
              </a>
            </p>
          </section>
        )}
        {tab === 'reg' && (
          <section class="formula-sec">
            <h3>Registro universale (convenzione del sito)</h3>
            <ul>
              <li>
                <code>00</code>: mantieni · <code>01</code>: scorrimento a destra (FF1→FF2…) ·{' '}
                <code>10</code>: sinistra · <code>11</code>: caricamento parallelo.
              </li>
            </ul>
            <h3>Sintesi con MUX (Shannon)</h3>
            <ul>
              <li>
                <code>f(x, y…) = x' · f(0, y…) + x · f(1, y…)</code> (MUX 2-a-1 con{' '}
                <code>S = x</code>, <code>d0 = f|x=0</code>, <code>d1 = f|x=1</code>).
              </li>
            </ul>
            <h3>Parità e distanza di Hamming</h3>
            <ul>
              <li>
                Con distanza minima <code>d_min</code>: rileva fino a <code>d_min − 1</code> errori,
                corregge fino a <code>⌊(d_min − 1)/2⌋</code> errori.
              </li>
              <li>
                Parità semplice ha <code>d_min = 2</code>; Hamming ha <code>d_min = 3</code> (bit di
                controllo in posizioni <code>1, 2, 4, 8…</code>).
              </li>
            </ul>
            <p class="hint">
              Approfondisci:{' '}
              <a
                href={href('teoria', 'reg', 'universale')}
                onClick={(e) => {
                  e.preventDefault();
                  go(href('teoria', 'reg', 'universale'));
                }}
              >
                Scheda Registri
              </a>{' '}
              ·{' '}
              <a
                href={href('teoria', 'cod', 'hamming')}
                onClick={(e) => {
                  e.preventDefault();
                  go(href('teoria', 'cod', 'hamming'));
                }}
              >
                Hamming
              </a>
            </p>
          </section>
        )}
      </div>
    </dialog>
  );
}
