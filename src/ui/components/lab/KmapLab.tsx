import { Fragment } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { canonical, formatBool, fromPatterns, parseBool, toDisplay } from '../../../engine/bool';
import { checkMinimal, minimizePos, minimizeSop } from '../../../engine/minimize';
import type { BoolFunction, Pattern, Tri } from '../../../engine/types';
import { kmapCellIndex, kmapLayout, patternToRects } from '../../../figures/kmap';
import { copyText } from '../../toast';
import { BoolView } from '../Md';

const GROUP_COLORS = [
  { fill: 'rgb(31 95 168 / 0.16)', stroke: '#1f5fa8' },
  { fill: 'rgb(29 122 58 / 0.16)', stroke: '#1d7a3a' },
  { fill: 'rgb(180 35 24 / 0.15)', stroke: '#b42318' },
  { fill: 'rgb(146 64 14 / 0.16)', stroke: '#92400e' },
  { fill: 'rgb(109 40 217 / 0.15)', stroke: '#6d28d9' },
  { fill: 'rgb(14 116 144 / 0.16)', stroke: '#0e7490' },
];

function KmapGrid(props: {
  vars: string[];
  values: Tri[];
  patterns?: Pattern[];
  essential?: Set<Pattern>;
  activePat?: number | null;
  onCellClick?: (idx: number) => void;
  onCellSet?: (idx: number, val: Tri) => void;
  interactive?: boolean;
}) {
  const layout = useMemo(() => kmapLayout(props.vars), [props.vars]);
  const rows = layout.rowCodes.length;
  const cols = layout.colCodes.length;
  const CELL = 56;
  const W = cols * CELL;
  const H = rows * CELL;
  const cellId = (r: number, c: number) => `kmap-${props.vars.join('')}-${r}-${c}`;
  const move = (r: number, c: number, dr: number, dc: number) => {
    const nr = (r + dr + rows) % rows;
    const nc = (c + dc + cols) % cols;
    document.getElementById(cellId(nr, nc))?.focus();
  };

  return (
    <div class="scroll-x">
      <div class="kmap-wrap">
        <div
          class="kmap-grid"
          style={{
            gridTemplateColumns: `auto repeat(${cols}, ${CELL}px)`,
          }}
        >
          <div class="kmap-corner mono small">
            {layout.rowVars.join('')} \ {layout.colVars.join('')}
          </div>
          {layout.colCodes.map((c) => (
            <div key={c} class="kmap-head mono">
              {c}
            </div>
          ))}
          {layout.rowCodes.map((rCode, r) => (
            <Fragment key={rCode}>
              <div class="kmap-head mono">{rCode}</div>
              {layout.colCodes.map((_, c) => {
                const idx = kmapCellIndex(layout.nVars, r, c);
                const val = props.values[idx] ?? '-';
                const txt = val === '-' ? '–' : String(val);
                return props.interactive && props.onCellClick ? (
                  <button
                    key={idx}
                    id={cellId(r, c)}
                    type="button"
                    class="kmap-cell mono"
                    aria-label={`Mintermine ${idx}: ${val === '-' ? 'don’t care' : val}`}
                    onClick={() => props.onCellClick!(idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        move(r, c, 0, 1);
                      } else if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        move(r, c, 0, -1);
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        move(r, c, 1, 0);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        move(r, c, -1, 0);
                      } else if (props.onCellSet) {
                        if (e.key === '0') {
                          e.preventDefault();
                          props.onCellSet(idx, 0);
                        } else if (e.key === '1') {
                          e.preventDefault();
                          props.onCellSet(idx, 1);
                        } else if (e.key === '-' || e.key === 'x' || e.key === 'X') {
                          e.preventDefault();
                          props.onCellSet(idx, '-');
                        }
                      }
                    }}
                  >
                    <span class="kmap-val">{txt}</span>
                    <sub class="kmap-idx">{idx}</sub>
                  </button>
                ) : (
                  <div key={idx} class="kmap-cell mono kmap-cell-ro">
                    <span class="kmap-val">{txt}</span>
                    <sub class="kmap-idx">{idx}</sub>
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>

        {props.patterns && props.patterns.length > 0 && (
          <svg
            class="kmap-overlay"
            viewBox={`0 0 ${W} ${H}`}
            style={{ width: `${W}px`, height: `${H}px` }}
            aria-hidden="true"
          >
            {props.patterns.map((pat, pi) => {
              const col = GROUP_COLORS[pi % GROUP_COLORS.length]!;
              const isEss = props.essential?.has(pat) ?? false;
              const dimmed =
                props.activePat !== null && props.activePat !== undefined && props.activePat !== pi;
              const inset = 4 + (pi % 4) * 3;
              return patternToRects(pat).map((rect, ri) => {
                const x = rect.c0 * CELL + (rect.wrapLeft ? -2 : inset);
                const y = rect.r0 * CELL + (rect.wrapTop ? -2 : inset);
                const w =
                  (rect.c1 - rect.c0 + 1) * CELL -
                  (rect.wrapLeft ? 0 : inset) -
                  (rect.wrapRight ? 0 : inset);
                const h =
                  (rect.r1 - rect.r0 + 1) * CELL -
                  (rect.wrapTop ? 0 : inset) -
                  (rect.wrapBottom ? 0 : inset);
                return (
                  <rect
                    key={`${pi}-${ri}`}
                    x={x}
                    y={y}
                    width={Math.max(8, w)}
                    height={Math.max(8, h)}
                    rx={8}
                    fill={col.fill}
                    stroke={col.stroke}
                    stroke-width={props.activePat === pi ? 3 : 2}
                    stroke-dasharray={isEss ? undefined : '5 3'}
                    opacity={dimmed ? 0.25 : 1}
                  />
                );
              });
            })}
          </svg>
        )}
      </div>
    </div>
  );
}

const CYCLE: Tri[] = [0, 1, '-'];

function makeFunction(vars: string[], values: Tri[]): BoolFunction {
  const on: number[] = [];
  const dc: number[] = [];
  values.forEach((v, i) => {
    if (v === 1) on.push(i);
    else if (v === '-') dc.push(i);
  });
  return { vars, on, dc };
}

/** Read-only / visual K-map helper embedded inside E2/E4 truth table exercises. */
export function KmapHelper(props: { vars: string[]; values: Tri[]; outputName: string }) {
  const f = useMemo(() => makeFunction(props.vars, props.values), [props.vars, props.values]);
  const res = useMemo(() => minimizeSop(f), [f]);
  return (
    <div class="kmap-helper-box">
      <p class="hint">
        Mappa di Karnaugh per <strong>{props.outputName}</strong> (calcolata sui valori inseriti
        nella tavola, i <code>-</code> restano indifferenti).
      </p>
      <KmapGrid
        vars={props.vars}
        values={props.values}
        patterns={res.solutions[0] ?? []}
        essential={new Set(res.essential)}
      />
    </div>
  );
}

export function KmapLab() {
  const [nVars, setNVars] = useState<2 | 3 | 4>(4);
  const [form, setForm] = useState<'sop' | 'pos'>('sop');
  const [values, setValues] = useState<Tri[]>(() => {
    const init = Array<Tri>(16).fill(0);
    for (const i of [0, 2, 5, 7, 8, 10, 13, 15]) init[i] = 1;
    init[15] = '-';
    return init;
  });
  const [coverIdx, setCoverIdx] = useState(0);
  const [activePat, setActivePat] = useState<number | null>(null);
  const [guess, setGuess] = useState('');

  const vars = ['a', 'b', 'c', 'd'].slice(0, nVars);
  const sliceValues = values.slice(0, 1 << nVars);
  const f = useMemo(() => makeFunction(vars, sliceValues), [vars, sliceValues]);
  const minRes = useMemo(() => (form === 'sop' ? minimizeSop(f) : minimizePos(f)), [f, form]);
  const can = useMemo(() => canonical(f), [f]);
  const safeCover = Math.min(coverIdx, Math.max(0, minRes.solutions.length - 1));
  const patterns = minRes.solutions[safeCover] ?? [];
  const expr = useMemo(() => fromPatterns(patterns, vars, form), [patterns, vars, form]);
  const essential = useMemo(() => new Set(minRes.essential), [minRes]);

  const setCell = (idx: number, val: Tri) => {
    setValues((prev) => {
      const next = [...prev];
      next[idx] = val;
      return next;
    });
    setCoverIdx(0);
  };

  const toggleCell = (idx: number) => {
    setValues((prev) => {
      const next = [...prev];
      const cur = next[idx] ?? 0;
      next[idx] = CYCLE[(CYCLE.indexOf(cur) + 1) % CYCLE.length]!;
      return next;
    });
    setCoverIdx(0);
  };

  const guessStatus = useMemo(() => {
    const raw = guess.trim();
    if (!raw) return null;
    const p = parseBool(raw);
    if (!p.ok) return { ok: false, msg: p.error };
    const chk = checkMinimal(p.value, f, form);
    if (chk.minimal) return { ok: true, msg: `Esatto! È una ${form.toUpperCase()} minima.` };
    if (!chk.equivalent)
      return {
        ok: false,
        msg: `Non equivalente (differisce sui mintermini ${chk.differences.slice(0, 6).join(', ')}).`,
      };
    return {
      ok: false,
      msg: `Equivalente ma non minima (${chk.cost.terms} termini, ${chk.cost.literals} letterali; ottimo ${chk.minCost.terms} / ${chk.minCost.literals}).`,
    };
  }, [guess, f, form]);

  return (
    <div class="lab-panel">
      <h2>Mappa di Karnaugh interattiva</h2>
      <p class="hint">
        Clicca sulle celle per ciclare <code>0 → 1 → –</code>. I gruppi con bordo continuo sono{' '}
        <strong>essenziali</strong>, quelli tratteggiati fanno parte della copertura minima scelta.
      </p>

      <div class="toolbar">
        <label class="small">
          Variabili{' '}
          <select
            value={nVars}
            onChange={(e) => {
              setNVars(Number(e.currentTarget.value) as 2 | 3 | 4);
              setCoverIdx(0);
              setActivePat(null);
            }}
          >
            <option value={2}>2 (a, b)</option>
            <option value={3}>3 (a, b, c)</option>
            <option value={4}>4 (a, b, c, d)</option>
          </select>
        </label>
        <label class="small">
          Forma{' '}
          <select
            value={form}
            onChange={(e) => {
              setForm(e.currentTarget.value as 'sop' | 'pos');
              setCoverIdx(0);
              setActivePat(null);
            }}
          >
            <option value="sop">SOP minima (raggruppa gli 1)</option>
            <option value="pos">POS minima (raggruppa gli 0)</option>
          </select>
        </label>
        <button
          type="button"
          class="btn small"
          onClick={() => {
            setValues(Array<Tri>(16).fill(0));
            setCoverIdx(0);
          }}
        >
          Azzera mappa
        </button>
        <button
          type="button"
          class="btn small"
          onClick={() => {
            const sop = minimizeSop(f);
            const pos = minimizePos(f);
            const sopText = sop.solutions[0]?.length
              ? formatBool(fromPatterns(sop.solutions[0], vars, 'sop'))
              : '0';
            const posText = pos.solutions[0]?.length
              ? formatBool(fromPatterns(pos.solutions[0], vars, 'pos'))
              : '1';
            copyText(
              `K-map (${vars.join(', ')}): ${can.sopText} | ${can.posText}\nSOP minima: ${sopText}\nPOS minima: ${posText}`,
              'Risultato K-map copiato',
            );
          }}
        >
          Copia risultato
        </button>
      </div>

      <div class="kmap-area">
        <KmapGrid
          vars={vars}
          values={sliceValues}
          patterns={patterns}
          essential={essential}
          activePat={activePat}
          interactive
          onCellClick={toggleCell}
          onCellSet={setCell}
        />

        <div class="kmap-info">
          <p>
            <strong>{form === 'sop' ? 'SOP minima' : 'POS minima'}:</strong>{' '}
            <BoolView nodes={toDisplay(expr)} />
          </p>
          <p class="small mono">
            {can.sopText} · {can.posText}
          </p>
          {minRes.solutions.length > 1 && (
            <div class="toolbar small">
              <span>Copertura minima:</span>
              {minRes.solutions.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  class={`btn small${i === safeCover ? ' primary' : ''}`}
                  onClick={() => {
                    setCoverIdx(i);
                    setActivePat(null);
                  }}
                >
                  #{i + 1}
                </button>
              ))}
            </div>
          )}
          {patterns.length > 0 && (
            <ul class="kmap-terms">
              {patterns.map((pat, pi) => {
                const col = GROUP_COLORS[pi % GROUP_COLORS.length]!;
                return (
                  <li key={pat}>
                    <button
                      type="button"
                      class="linklike mono"
                      style={{ borderLeft: `4px solid ${col.stroke}`, paddingLeft: '6px' }}
                      onMouseEnter={() => setActivePat(pi)}
                      onMouseLeave={() => setActivePat(null)}
                      onClick={() => setActivePat(activePat === pi ? null : pi)}
                    >
                      {pat} <BoolView nodes={toDisplay(fromPatterns([pat], vars, form))} />
                    </button>{' '}
                    {essential.has(pat) && <span class="badge">essenziale</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div class="field">
        <label for="kmap-guess">Verifica la tua espressione ({form.toUpperCase()})</label>
        <input
          id="kmap-guess"
          type="text"
          class="mono"
          placeholder={`es. ${vars[0]}'${vars[1]} + …`}
          value={guess}
          onInput={(e) => setGuess(e.currentTarget.value)}
        />
        {guessStatus && (
          <p class={guessStatus.ok ? 'feedback ok' : 'feedback ko'} role="status">
            {guessStatus.msg}
          </p>
        )}
      </div>
    </div>
  );
}
