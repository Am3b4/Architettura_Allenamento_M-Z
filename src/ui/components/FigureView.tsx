// A figure drawn by the site (UAC-FIG-1): SVG in a scrollable frame with zoom buttons,
// readable on desktop and enlargeable on mobile.

import { useEffect, useMemo, useState } from 'preact/hooks';
import { nextState, simulateComb } from '../../engine/circuit';
import type { Figure } from '../../engine/types';
import { renderFigure } from '../../figures';

const STEPS = [1, 1.35, 1.75, 2.25, 3];
export const FIT = 1.35;

export function FigureView(props: {
  figure: Figure;
  interactive?: boolean;
  defaultSimulate?: boolean;
}) {
  const { figure } = props;
  const isNetlist = figure.kind === 'netlist';
  const ffs = useMemo(
    () => (isNetlist ? figure.netlist.components.filter((c) => c.kind === 'ff') : []),
    [figure, isNetlist],
  );
  const initState = useMemo(() => {
    const out: Record<string, 0 | 1> = {};
    for (const f of ffs) out[f.q] = f.init === 'set' ? 1 : 0;
    return out;
  }, [ffs]);

  const [simOn, setSimOn] = useState(Boolean(props.interactive && props.defaultSimulate));
  const [inputs, setInputs] = useState<Record<string, 0 | 1>>({});
  const [ffState, setFfState] = useState<Record<string, 0 | 1>>(initState);
  const [simErr, setSimErr] = useState('');

  useEffect(() => {
    setSimOn(Boolean(props.interactive && props.defaultSimulate));
    setInputs({});
    setFfState(initState);
    setSimErr('');
  }, [figure, props.interactive, props.defaultSimulate, initState]);

  const effectiveInputs = useMemo(() => {
    if (!isNetlist) return {};
    const out: Record<string, 0 | 1> = {};
    for (const x of figure.netlist.inputs) out[x] = inputs[x] ?? 0;
    return out;
  }, [isNetlist, figure, inputs]);

  const signals = useMemo(() => {
    if (!props.interactive || !simOn || !isNetlist) return undefined;
    try {
      return simulateComb(figure.netlist, effectiveInputs, ffState);
    } catch {
      return undefined;
    }
  }, [props.interactive, simOn, isNetlist, figure, effectiveInputs, ffState]);

  const svg = useMemo(
    () => renderFigure(figure, signals ? { signals } : undefined),
    [figure, signals],
  );
  const natural = useMemo(
    () => Number(/^<svg\b[^>]*\bwidth="(\d+(?:\.\d+)?)"/.exec(svg)?.[1] ?? 0),
    [svg],
  );
  // null = fit to the available width.
  const [zoom, setZoom] = useState<number | null>(null);
  useEffect(() => {
    setZoom(null);
  }, [figure]);
  const idx = zoom === null ? -1 : STEPS.indexOf(zoom);
  // "Adatta": a bit larger than the natural size, never wider than the frame.
  const style =
    natural > 0
      ? zoom === null
        ? { width: `${Math.round(natural * FIT)}px`, maxWidth: '100%' }
        : { width: `${Math.round(natural * zoom)}px` }
      : undefined;
  return (
    <figure class="figure">
      <div class={`figure-frame${zoom === null ? ' fit' : ''}`}>
        <div class="figure-inner" style={style} dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
      <figcaption>
        {figure.caption && <span>{figure.caption}</span>}
        <span class="figure-zoom" role="group" aria-label="Ingrandimento della figura">
          {props.interactive && isNetlist && (
            <button
              type="button"
              class={`btn small${simOn ? ' primary' : ''}`}
              aria-pressed={simOn}
              onClick={() => setSimOn((v) => !v)}
            >
              Simula circuito
            </button>
          )}
          <button
            type="button"
            class="btn small"
            aria-label="Riduci"
            disabled={idx === 0}
            onClick={() => setZoom(STEPS[Math.max(0, idx < 0 ? 0 : idx - 1)]!)}
          >
            −
          </button>
          <button
            type="button"
            class="btn small"
            aria-pressed={zoom === null}
            onClick={() => setZoom(null)}
          >
            Adatta
          </button>
          <button
            type="button"
            class="btn small"
            aria-label="Ingrandisci"
            disabled={idx === STEPS.length - 1}
            onClick={() => setZoom(STEPS[idx < 0 ? 2 : Math.min(STEPS.length - 1, idx + 1)]!)}
          >
            +
          </button>
        </span>
      </figcaption>
      {props.interactive && simOn && isNetlist && (
        <div class="sim-bar">
          <div class="sim-inputs">
            {figure.netlist.inputs.map((x) => {
              const v = effectiveInputs[x] ?? 0;
              return (
                <button
                  key={x}
                  type="button"
                  class={`btn small mono${v === 1 ? ' primary' : ''}`}
                  onClick={() => setInputs((prev) => ({ ...prev, [x]: prev[x] === 1 ? 0 : 1 }))}
                >
                  {x} = {v}
                </button>
              );
            })}
            {ffs.length > 0 && (
              <>
                <button
                  type="button"
                  class="btn small"
                  onClick={() => {
                    try {
                      setFfState((s) => nextState(figure.netlist, effectiveInputs, s));
                      setSimErr('');
                    } catch (e) {
                      setSimErr(e instanceof Error ? e.message : String(e));
                    }
                  }}
                >
                  Colpo di clock (CLK)
                </button>
                <button
                  type="button"
                  class="btn small"
                  onClick={() => {
                    setFfState(initState);
                    setSimErr('');
                  }}
                >
                  Reset FF
                </button>
              </>
            )}
          </div>
          {signals && (
            <p class="hint mono">
              Uscite: {figure.netlist.outputs.map((o) => `${o}=${signals[o]}`).join(' · ')}
              {ffs.length > 0 && ` | Stato: ${ffs.map((f) => `${f.q}=${ffState[f.q]}`).join(', ')}`}
            </p>
          )}
          {simErr && <p class="field-error">{simErr}</p>}
        </div>
      )}
    </figure>
  );
}
