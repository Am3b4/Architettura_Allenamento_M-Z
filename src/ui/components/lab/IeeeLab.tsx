import { useMemo, useState } from 'preact/hooks';
import { parseReal } from '../../../engine/answers';
import {
  addHalf,
  decodeHalf,
  encodeHalf,
  formatHex,
  halfFromBits,
  halfRoundingDetail,
  parseHalf,
  subHalf,
} from '../../../engine/ieee754';
import { copyText } from '../../toast';

const PRESETS: { label: string; value: string }[] = [
  { label: '+0', value: '0' },
  { label: '−0', value: '-0' },
  { label: '+∞', value: '+inf' },
  { label: 'NaN', value: 'NaN' },
  { label: 'min subnormale', value: String(2 ** -24) },
  { label: '1,0', value: '1' },
  { label: '−21,76', value: '-21,76' },
];

export function IeeeLab() {
  const [bits, setBits] = useState(0x4ec0); // +27
  const [decText, setDecText] = useState('27');
  const [hexText, setHexText] = useState('4EC0');
  const [decErr, setDecErr] = useState('');
  const [hexErr, setHexErr] = useState('');

  // Op A ± B state
  const [opA, setOpA] = useState('-224');
  const [opB, setOpB] = useState('128');
  const [opKind, setOpKind] = useState<'add' | 'sub'>('add');

  const decoded = useMemo(() => decodeHalf(bits), [bits]);

  const parsedDec = useMemo(() => {
    const r = parseReal(decText);
    return r.ok ? r.value : null;
  }, [decText]);

  const rounding = useMemo(
    () => (parsedDec !== null ? halfRoundingDetail(parsedDec) : null),
    [parsedDec],
  );

  const syncFromBits = (nextBits: number) => {
    const b = nextBits & 0xffff;
    setBits(b);
    const hv = halfFromBits(b);
    setHexText(hv.hex.slice(2));
    setDecText(
      Number.isNaN(hv.value)
        ? 'NaN'
        : !Number.isFinite(hv.value)
          ? hv.value < 0
            ? '-inf'
            : '+inf'
          : Object.is(hv.value, -0)
            ? '-0'
            : String(hv.value).replace('.', ','),
    );
    setDecErr('');
    setHexErr('');
  };

  const onDecInput = (raw: string) => {
    setDecText(raw);
    const p = parseReal(raw);
    if (!p.ok) {
      setDecErr(p.error);
      return;
    }
    setDecErr('');
    setHexErr('');
    const enc = encodeHalf(p.value);
    setBits(enc.bits);
    setHexText(enc.hex.slice(2));
  };

  const onHexInput = (raw: string) => {
    setHexText(raw);
    const p = parseHalf(raw);
    if (!p.ok) {
      setHexErr(p.error);
      return;
    }
    setHexErr('');
    setDecErr('');
    const hv = halfFromBits(p.value);
    setBits(p.value);
    setDecText(
      Number.isNaN(hv.value)
        ? 'NaN'
        : !Number.isFinite(hv.value)
          ? hv.value < 0
            ? '-inf'
            : '+inf'
          : Object.is(hv.value, -0)
            ? '-0'
            : String(hv.value).replace('.', ','),
    );
  };

  const opResult = useMemo(() => {
    const a = parseReal(opA);
    const b = parseReal(opB);
    if (!a.ok || !b.ok) return null;
    const ha = encodeHalf(a.value).bits;
    const hb = encodeHalf(b.value).bits;
    return opKind === 'add' ? addHalf(ha, hb) : subHalf(ha, hb);
  }, [opA, opB, opKind]);

  const bin16 = bits.toString(2).padStart(16, '0');
  const expRaw = (bits >> 10) & 0x1f;

  return (
    <div class="lab-panel">
      <h2>Convertitore interattivo IEEE 754 Half-Precision (16 bit)</h2>
      <p class="hint">
        Clicca sui 16 bit oppure modifica decimale/frazione o esadecimale: tutto si aggiorna in
        tempo reale.
      </p>

      <div class="toolbar lab-presets" role="group" aria-label="Valori di esempio">
        {PRESETS.map((p) => (
          <button key={p.label} type="button" class="btn small" onClick={() => onDecInput(p.value)}>
            {p.label}
          </button>
        ))}
        <button
          type="button"
          class="btn small"
          onClick={() => {
            const lines = [
              `IEEE 754 Half-Precision: ${decoded.hex} (${decoded.fields.sign} ${decoded.fields.exponent} ${decoded.fields.mantissa})`,
              `Classe: ${decoded.class} | Valore: ${Number.isNaN(decoded.value) ? 'NaN' : Object.is(decoded.value, -0) ? '-0' : String(decoded.value)}`,
            ];
            if (opResult) {
              lines.push(
                `${opA} ${opKind === 'add' ? '+' : '-'} ${opB} = ${opResult.result.hex} (${opResult.result.fields.sign} ${opResult.result.fields.exponent} ${opResult.result.fields.mantissa}) = ${String(opResult.result.value)}`,
              );
            }
            copyText(lines.join('\n'), 'Risultato IEEE 754 copiato');
          }}
        >
          Copia risultato
        </button>
      </div>

      <div class="bit-strip" role="group" aria-label="16 bit IEEE 754 half-precision">
        {[...bin16].map((bit, idx) => {
          const role = idx === 0 ? 'sign' : idx <= 5 ? 'exp' : 'man';
          const roleLabel =
            idx === 0
              ? 'Segno'
              : idx <= 5
                ? `Esponente bit ${5 - idx}`
                : `Mantissa bit ${15 - idx}`;
          return (
            <button
              key={idx}
              type="button"
              class={`bit-btn bit-${role}`}
              aria-label={`${roleLabel}: ${bit}`}
              aria-pressed={bit === '1'}
              onClick={() => syncFromBits(bits ^ (1 << (15 - idx)))}
            >
              {bit}
            </button>
          );
        })}
      </div>
      <p class="small muted">
        <span class="badge">Segno (1)</span> · <span class="badge">Esponente (5, bias 15)</span> ·{' '}
        <span class="badge">Mantissa (10)</span>
      </p>

      <div class="lab-inputs">
        <label>
          Decimale o frazione
          <input
            type="text"
            class="mono"
            value={decText}
            aria-invalid={decErr ? true : undefined}
            onInput={(e) => onDecInput(e.currentTarget.value)}
          />
          {decErr && <span class="field-error">{decErr}</span>}
        </label>
        <label>
          Esadecimale (16 bit)
          <input
            type="text"
            class="mono"
            autocapitalize="characters"
            value={hexText}
            aria-invalid={hexErr ? true : undefined}
            onInput={(e) => onHexInput(e.currentTarget.value)}
          />
          {hexErr && <span class="field-error">{hexErr}</span>}
        </label>
      </div>

      <dl class="expected lab-breakdown">
        <div>
          <dt>Esadecimale</dt>
          <dd class="mono">{decoded.hex}</dd>
        </div>
        <div>
          <dt>Classe</dt>
          <dd>{decoded.class}</dd>
        </div>
        <div>
          <dt>Esponente</dt>
          <dd class="mono">
            {decoded.fields.exponent} ({expRaw} − 15 ={' '}
            {expRaw === 0 ? '−14 (denorm)' : expRaw === 31 ? 'speciale' : expRaw - 15})
          </dd>
        </div>
        <div>
          <dt>Mantissa</dt>
          <dd class="mono">
            {expRaw === 0 ? '0' : '1'}.{decoded.fields.mantissa}
          </dd>
        </div>
        <div>
          <dt>Valore esatto</dt>
          <dd class="mono">
            {Number.isNaN(decoded.value)
              ? 'NaN'
              : Object.is(decoded.value, -0)
                ? '−0'
                : String(decoded.value)}
          </dd>
        </div>
      </dl>

      {rounding && !rounding.exact && (
        <div class="notice lab-rounding" role="status">
          <strong>Arrotondamento necessario:</strong> Guard = <code>{rounding.guard}</code>, Round ={' '}
          <code>{rounding.round}</code>, Sticky = <code>{rounding.sticky}</code>.
          Round-to-nearest-even: <code>{formatHex(rounding.rneBits)}</code> · Troncamento:{' '}
          <code>{formatHex(rounding.truncBits)}</code>
          {rounding.differs ? ' (differiscono!)' : ' (coincidono su questo valore)'}
        </div>
      )}

      <h3>Operazione A ± B passo-passo</h3>
      <div class="lab-inputs">
        <label>
          A (decimale o frazione)
          <input
            type="text"
            class="mono"
            value={opA}
            onInput={(e) => setOpA(e.currentTarget.value)}
          />
        </label>
        <label>
          Operazione
          <select
            value={opKind}
            onChange={(e) => setOpKind(e.currentTarget.value as 'add' | 'sub')}
          >
            <option value="add">A + B</option>
            <option value="sub">A − B</option>
          </select>
        </label>
        <label>
          B (decimale o frazione)
          <input
            type="text"
            class="mono"
            value={opB}
            onInput={(e) => setOpB(e.currentTarget.value)}
          />
        </label>
      </div>
      {opResult ? (
        <div class="lab-op-result">
          <p>
            Risultato:{' '}
            <strong class="mono">
              {opResult.result.hex} ({opResult.result.fields.sign} {opResult.result.fields.exponent}{' '}
              {opResult.result.fields.mantissa}) = {String(opResult.result.value)}
            </strong>
          </p>
          <ol class="steps">
            {opResult.steps.map((s, i) => (
              <li key={i}>
                <span class="step-label">{s.label}:</span>{' '}
                <span class="mono step-value">{s.value}</span>
                {s.note && <span class="muted"> — {s.note}</span>}
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p class="hint">Inserisci due numeri validi per vedere tutti i passaggi.</p>
      )}
    </div>
  );
}
