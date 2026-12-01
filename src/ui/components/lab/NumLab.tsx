import { useMemo, useState } from 'preact/hooks';
import { hammingCorrect, hammingEncodeDetail, parityDetail } from '../../../engine/codes';
import {
  convertBase,
  invertBits,
  parseInBase,
  range,
  rippleCarryAdd,
  toBase,
  toBits,
} from '../../../engine/numbers';
import { copyText } from '../../toast';

type Mode = 'basi' | 'ca2' | 'codici';

function toGray(bits: string): string {
  if (!bits) return '';
  let out = bits[0]!;
  for (let i = 1; i < bits.length; i++) {
    out += String(Number(bits[i - 1]) ^ Number(bits[i]));
  }
  return out;
}

export function NumLab() {
  const [mode, setMode] = useState<Mode>('basi');

  // --- Basi
  const [rawNum, setRawNum] = useState('2D');
  const [fromBase, setFromBase] = useState(16);
  const [toB, setToB] = useState(2);

  const baseRes = useMemo(() => {
    const p = parseInBase(rawNum, fromBase);
    if (!p.ok) return { ok: false as const, error: p.error };
    const conv = convertBase(rawNum, fromBase, toB);
    return {
      ok: true as const,
      dec: p.value,
      b2: toBase(p.value, 2),
      b8: toBase(p.value, 8),
      b10: toBase(p.value, 10),
      b16: toBase(p.value, 16),
      steps: conv.steps,
    };
  }, [rawNum, fromBase, toB]);

  // --- CA2 e Ripple-Carry
  const [width, setWidth] = useState(6);
  const [valA, setValA] = useState('-20');
  const [valB, setValB] = useState('15');
  const [op, setOp] = useState<'+' | '-'>('+');

  const ca2Res = useMemo(() => {
    const rng = range(width, 'twosComplement');
    const na = Number(valA.trim());
    const nb = Number(valB.trim());
    if (!Number.isInteger(na) || !Number.isInteger(nb)) {
      return { ok: false as const, error: 'Inserisci due numeri interi decimali.' };
    }
    const ba = toBits(na, width, 'twosComplement');
    if (!ba.ok) return { ok: false as const, error: `Operando A: ${ba.error}` };
    const bb = toBits(nb, width, 'twosComplement');
    if (!bb.ok) return { ok: false as const, error: `Operando B: ${bb.error}` };

    const invB = op === '-' ? invertBits(bb.value) : bb.value;
    const rc = rippleCarryAdd(ba.value, invB, op === '-' ? 1 : 0);
    const cinMsb = Number(rc.carriesIn[0]) as 0 | 1;
    const coutMsb = rc.carryOut;
    return {
      ok: true as const,
      rng,
      aBits: ba.value,
      bBits: bb.value,
      effB: invB,
      rc,
      cinMsb,
      coutMsb,
    };
  }, [width, valA, valB, op]);

  // --- Codici
  const [dataBits, setDataBits] = useState('1011');
  const [flipPos, setFlipPos] = useState(0);

  const codeRes = useMemo(() => {
    const clean = dataBits.replace(/\s+/g, '');
    if (!/^[01]{2,11}$/.test(clean)) {
      return { ok: false as const, error: 'Inserisci una parola binaria tra 2 e 11 bit (0/1).' };
    }
    const even = parityDetail(clean, 'even');
    const odd = parityDetail(clean, 'odd');
    const ham = hammingEncodeDetail(clean);
    const safeFlip = Math.min(Math.max(0, flipPos), ham.length);
    const received =
      safeFlip > 0
        ? ham.word.slice(0, safeFlip - 1) +
          (ham.word[safeFlip - 1] === '1' ? '0' : '1') +
          ham.word.slice(safeFlip)
        : ham.word;
    const corr = hammingCorrect(received);
    return {
      ok: true as const,
      clean,
      gray: toGray(clean),
      even,
      odd,
      ham,
      received,
      corr,
    };
  }, [dataBits, flipPos]);

  return (
    <section aria-labelledby="num-lab-h">
      <h2 id="num-lab-h">Numeri, Complemento a 2 e Codici</h2>
      <div class="tabs-field" role="group" aria-label="Strumento numerico">
        {(
          [
            ['basi', 'Conversioni tra basi'],
            ['ca2', 'Ca2 & Somma Ripple-Carry'],
            ['codici', 'Parità, Gray & Hamming'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            class={`btn small${mode === k ? ' primary' : ''}`}
            onClick={() => setMode(k)}
          >
            {lbl}
          </button>
        ))}
        <button
          type="button"
          class="btn small"
          onClick={() => {
            if (mode === 'basi' && baseRes.ok) {
              copyText(
                `${rawNum} (base ${fromBase}) → Bin: ${baseRes.b2} | Ott: ${baseRes.b8} | Dec: ${baseRes.b10} | Hex: 0x${baseRes.b16}`,
                'Conversioni copiate',
              );
            } else if (mode === 'ca2' && ca2Res.ok) {
              copyText(
                `Ca2 ${width} bit: ${valA} (${ca2Res.aBits}) ${op} ${valB} (${ca2Res.bBits}) = ${ca2Res.rc.sum} (c_in=${ca2Res.cinMsb}, c_out=${ca2Res.coutMsb}, ${ca2Res.rc.overflow ? 'OVERFLOW' : 'ok'})`,
                'Somma Ca2 copiata',
              );
            } else if (mode === 'codici' && codeRes.ok) {
              copyText(
                `Dati: ${codeRes.clean} | Gray: ${codeRes.gray} | Parità pari: ${codeRes.even.word} | Hamming: ${codeRes.ham.word}`,
                'Codici copiati',
              );
            }
          }}
        >
          Copia risultato
        </button>
      </div>

      {mode === 'basi' && (
        <div>
          <div class="lab-inputs">
            <label>
              <span>Valore</span>
              <input
                type="text"
                class="mono"
                value={rawNum}
                onInput={(e) => setRawNum(e.currentTarget.value)}
              />
            </label>
            <label>
              <span>Base di partenza</span>
              <select value={fromBase} onChange={(e) => setFromBase(Number(e.currentTarget.value))}>
                {[2, 8, 10, 16].map((b) => (
                  <option key={b} value={b}>
                    Base {b}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Passaggi verso base</span>
              <select value={toB} onChange={(e) => setToB(Number(e.currentTarget.value))}>
                {[2, 8, 10, 16].map((b) => (
                  <option key={b} value={b}>
                    Base {b}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!baseRes.ok ? (
            <p class="field-error">{baseRes.error}</p>
          ) : (
            <>
              <div class="summary">
                <dl class="mono">
                  <div>
                    <dt>Binario (2)</dt>
                    <dd>{baseRes.b2}</dd>
                  </div>
                  <div>
                    <dt>Ottale (8)</dt>
                    <dd>{baseRes.b8}</dd>
                  </div>
                  <div>
                    <dt>Decimale (10)</dt>
                    <dd>{baseRes.b10}</dd>
                  </div>
                  <div>
                    <dt>Esadecimale (16)</dt>
                    <dd>0x{baseRes.b16}</dd>
                  </div>
                </dl>
              </div>
              <ol class="steps">
                {baseRes.steps.map((s, i) => (
                  <li key={i}>
                    <strong>{s.label}:</strong> <span class="mono">{s.value}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}

      {mode === 'ca2' && (
        <div>
          <div class="lab-inputs">
            <label>
              <span>Bit (n)</span>
              <select value={width} onChange={(e) => setWidth(Number(e.currentTarget.value))}>
                {[4, 5, 6, 8, 10, 12].map((w) => (
                  <option key={w} value={w}>
                    {w} bit
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Operando A</span>
              <input type="number" value={valA} onInput={(e) => setValA(e.currentTarget.value)} />
            </label>
            <label>
              <span>Operazione</span>
              <select value={op} onChange={(e) => setOp(e.currentTarget.value === '-' ? '-' : '+')}>
                <option value="+">A + B</option>
                <option value="-">A − B (A + ~B + 1)</option>
              </select>
            </label>
            <label>
              <span>Operando B</span>
              <input type="number" value={valB} onInput={(e) => setValB(e.currentTarget.value)} />
            </label>
          </div>
          {!ca2Res.ok ? (
            <p class="field-error">{ca2Res.error}</p>
          ) : (
            <>
              <p class="hint">
                Intervallo rappresentabile su {width} bit:{' '}
                <strong class="mono">
                  [{ca2Res.rng.min}, +{ca2Res.rng.max}]
                </strong>
              </p>
              <div class="summary">
                <dl class="mono">
                  <div>
                    <dt>A in Ca2</dt>
                    <dd>{ca2Res.aBits}</dd>
                  </div>
                  <div>
                    <dt>{op === '-' ? '~B (cin = 1)' : 'B in Ca2'}</dt>
                    <dd>{ca2Res.effB}</dd>
                  </div>
                  <div>
                    <dt>Risultato ({width} bit)</dt>
                    <dd>
                      {ca2Res.rc.sum} (dec:{' '}
                      {ca2Res.rc.sum[0] === '1'
                        ? parseInt(ca2Res.rc.sum, 2) - 2 ** width
                        : parseInt(ca2Res.rc.sum, 2)}
                      )
                    </dd>
                  </div>
                  <div>
                    <dt>Riporti su MSB</dt>
                    <dd>
                      c_in = {ca2Res.cinMsb}, c_out = {ca2Res.coutMsb} →{' '}
                      <strong class={ca2Res.rc.overflow ? 'verdict ko' : 'verdict ok'}>
                        {ca2Res.rc.overflow ? 'OVERFLOW' : 'Nessun overflow'}
                      </strong>
                    </dd>
                  </div>
                </dl>
              </div>
              <div class="scroll-x">
                <table class="tt mono">
                  <thead>
                    <tr>
                      <th>Posizione bit</th>
                      {Array.from({ length: width }, (_, k) => (
                        <th key={k}>{width - 1 - k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>c_in</td>
                      {[...ca2Res.rc.carriesIn].map((c, i) => (
                        <td key={i} class="muted">
                          {c}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>A</td>
                      {[...ca2Res.aBits].map((c, i) => (
                        <td key={i}>{c}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>{op === '-' ? '~B' : 'B'}</td>
                      {[...ca2Res.effB].map((c, i) => (
                        <td key={i}>{c}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Somma</td>
                      {[...ca2Res.rc.sum].map((c, i) => (
                        <td key={i}>
                          <strong>{c}</strong>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>c_out</td>
                      {[...ca2Res.rc.carriesOut].map((c, i) => (
                        <td key={i} class="muted">
                          {c}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {mode === 'codici' && (
        <div>
          <div class="lab-inputs">
            <label>
              <span>Messaggio binario (2–11 bit)</span>
              <input
                type="text"
                class="mono"
                value={dataBits}
                onInput={(e) => setDataBits(e.currentTarget.value)}
              />
            </label>
            {codeRes.ok && (
              <label>
                <span>Simula errore singolo (posizione Hamming)</span>
                <select value={flipPos} onChange={(e) => setFlipPos(Number(e.currentTarget.value))}>
                  <option value={0}>Nessun errore</option>
                  {Array.from({ length: codeRes.ham.length }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      Inverti bit in posizione {i + 1}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {!codeRes.ok ? (
            <p class="field-error">{codeRes.error}</p>
          ) : (
            <div class="summary">
              <dl class="mono">
                <div>
                  <dt>Codice Gray</dt>
                  <dd>{codeRes.gray}</dd>
                </div>
                <div>
                  <dt>Parità pari / dispari (in coda)</dt>
                  <dd>
                    {codeRes.even.word} / {codeRes.odd.word}
                  </dd>
                </div>
                <div>
                  <dt>Hamming (parità pari)</dt>
                  <dd>
                    {codeRes.ham.word} (controlli in pos. {codeRes.ham.parityPositions.join(', ')})
                  </dd>
                </div>
                <div>
                  <dt>Parola ricevuta → Sindrome</dt>
                  <dd>
                    {codeRes.received} → sindrome {codeRes.corr.syndrome}{' '}
                    {codeRes.corr.errorPosition
                      ? `(corretto bit ${codeRes.corr.errorPosition} → ${codeRes.corr.corrected})`
                      : '(nessun errore)'}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
