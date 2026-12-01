import { useMemo, useState } from 'preact/hooks';
import {
  canonical,
  cost,
  formatBool,
  fromPatterns,
  functionFromTable,
  matchesFunction,
  parseBool,
  toDisplay,
  toNand,
  toNor,
  truthTable,
  variables,
} from '../../../engine/bool';
import { gateCount } from '../../../engine/detect-bool';
import { minimizePos, minimizeSop } from '../../../engine/minimize';
import type { Tri } from '../../../engine/types';
import { copyText } from '../../toast';
import { BoolView } from '../Md';

const KEYS = [
  ["'", "'"],
  ['+', '+'],
  ['·', '*'],
  ['^', '^'],
  ['(', '('],
  [')', ')'],
  ['NAND', 'NAND(,)'],
  ['NOR', 'NOR(,)'],
] as const;

export function BoolLab() {
  const [exprText, setExprText] = useState("a'b + b'c + ac");
  const [cmpText, setCmpText] = useState('');

  const analysis = useMemo(() => {
    const trimmed = exprText.trim();
    if (!trimmed) return null;
    const p1 = parseBool(trimmed);
    if (!p1.ok) return { ok: false as const, error: p1.error };

    let vars = variables(p1.value);
    const cmpTrim = cmpText.trim();
    let p2Expr = null;
    let cmpError: string | null = null;
    if (cmpTrim) {
      const p2 = parseBool(cmpTrim);
      if (!p2.ok) cmpError = p2.error;
      else {
        p2Expr = p2.value;
        vars = [...new Set([...vars, ...variables(p2.value)])].sort();
      }
    }
    if (vars.length === 0) vars = ['a'];
    if (vars.length > 5) {
      return {
        ok: false as const,
        error: `Troppi ingressi (${vars.length}): la tavola interattiva supporta fino a 5 variabili.`,
      };
    }

    const tt1 = truthTable(p1.value, vars);
    const fn1 = functionFromTable(tt1);
    const canon = canonical(fn1);
    const sop = minimizeSop(fn1);
    const pos = minimizePos(fn1);
    const firstSop = sop.solutions[0]?.length
      ? fromPatterns(sop.solutions[0], vars, 'sop')
      : p1.value;
    const firstPos = pos.solutions[0]?.length
      ? fromPatterns(pos.solutions[0], vars, 'pos')
      : p1.value;
    const nandExpr = toNand(firstSop);
    const norExpr = toNor(firstPos);

    let tt2: Tri[] | null = null;
    let diffs: number[] = [];
    if (p2Expr) {
      tt2 = truthTable(p2Expr, vars).values;
      diffs = matchesFunction(p2Expr, fn1).differences;
    }

    return {
      ok: true as const,
      expr: p1.value,
      vars,
      values1: tt1.values,
      values2: tt2,
      diffs,
      cmpError,
      canon,
      sopExprs: sop.solutions.slice(0, 4).map((s) => fromPatterns(s, vars, 'sop')),
      sopCost: sop.cost,
      posExprs: pos.solutions.slice(0, 4).map((s) => fromPatterns(s, vars, 'pos')),
      posCost: pos.cost,
      nandExpr,
      nandGates: gateCount(nandExpr, 'nand'),
      norExpr,
      norGates: gateCount(norExpr, 'nor'),
      origCost: cost(p1.value),
    };
  }, [exprText, cmpText]);

  const insertKey = (token: string) => setExprText((s) => s + token);

  return (
    <section aria-labelledby="bool-lab-h">
      <h2 id="bool-lab-h">Analizzatore booleano &amp; Tavola di verità</h2>
      <p class="hint">
        Inserisci un’espressione (es. <code>a'b + bc</code>, <code>(a + b)' * c</code>,{' '}
        <code>NAND(a, b)</code>) per ottenere tavola di verità, forme canoniche, SOP/POS minime e
        forme all-NAND / all-NOR. Puoi inserire una seconda espressione per verificarne
        l’equivalenza.
      </p>

      <div class="lab-inputs">
        <label>
          <span>Espressione principale f</span>
          <input
            type="text"
            class="mono"
            size={36}
            autocomplete="off"
            spellcheck={false}
            value={exprText}
            onInput={(e) => setExprText(e.currentTarget.value)}
          />
        </label>
        <label>
          <span>Confronta con g (opzionale)</span>
          <input
            type="text"
            class="mono"
            size={32}
            placeholder="es. a'b + b'c"
            autocomplete="off"
            spellcheck={false}
            value={cmpText}
            onInput={(e) => setCmpText(e.currentTarget.value)}
          />
        </label>
      </div>

      <div class="bool-keypad" role="group" aria-label="Tastierino operatori booleani">
        {KEYS.map(([lbl, tok]) => (
          <button
            key={lbl}
            type="button"
            class="btn small"
            onClick={() => insertKey(tok)}
            title={`Inserisci ${tok}`}
          >
            {lbl}
          </button>
        ))}
        {analysis?.ok && (
          <button
            type="button"
            class="btn small"
            onClick={() => {
              const txt = [
                `f = ${formatBool(analysis.expr)}`,
                `Σm(${analysis.canon.minterms.join(', ')}) | ΠM(${analysis.canon.maxterms.join(', ')})`,
                `SOP minima: ${analysis.sopExprs.map(formatBool).join(' · ')}`,
                `POS minima: ${analysis.posExprs.map(formatBool).join(' · ')}`,
                `All-NAND (${analysis.nandGates}): ${formatBool(analysis.nandExpr)}`,
                `All-NOR (${analysis.norGates}): ${formatBool(analysis.norExpr)}`,
              ].join('\n');
              copyText(txt, 'Analisi booleana copiata');
            }}
          >
            Copia risultato
          </button>
        )}
      </div>

      {analysis && !analysis.ok && (
        <p class="field-error" role="alert">
          {analysis.error}
        </p>
      )}
      {analysis?.ok && analysis.cmpError && (
        <p class="field-error" role="alert">
          Espressione di confronto g: {analysis.cmpError}
        </p>
      )}

      {analysis?.ok && (
        <>
          <div class="summary">
            <dl>
              <div>
                <dt>Forma letta</dt>
                <dd>
                  <BoolView nodes={toDisplay(analysis.expr)} /> ({analysis.origCost.literals}{' '}
                  letterali)
                </dd>
              </div>
              <div>
                <dt>Forme canoniche</dt>
                <dd class="mono">
                  Σm({analysis.canon.minterms.join(', ')}) · ΠM({analysis.canon.maxterms.join(', ')}
                  )
                </dd>
              </div>
              <div>
                <dt>SOP minima ({analysis.sopCost.literals} lit.)</dt>
                <dd>
                  {analysis.sopExprs.map((e, i) => (
                    <span key={i}>
                      {i > 0 && ' · '}
                      <BoolView nodes={toDisplay(e)} />
                    </span>
                  ))}
                </dd>
              </div>
              <div>
                <dt>POS minima ({analysis.posCost.literals} lit.)</dt>
                <dd>
                  {analysis.posExprs.map((e, i) => (
                    <span key={i}>
                      {i > 0 && ' · '}
                      <BoolView nodes={toDisplay(e)} />
                    </span>
                  ))}
                </dd>
              </div>
              <div>
                <dt>All-NAND ({analysis.nandGates} porte)</dt>
                <dd class="mono">{formatBool(analysis.nandExpr)}</dd>
              </div>
              <div>
                <dt>All-NOR ({analysis.norGates} porte)</dt>
                <dd class="mono">{formatBool(analysis.norExpr)}</dd>
              </div>
              {analysis.values2 && (
                <div>
                  <dt>Confronto f vs g</dt>
                  <dd>
                    {analysis.diffs.length === 0 ? (
                      <span class="verdict ok">Equivalenti su tutte le righe</span>
                    ) : (
                      <span class="verdict ko">
                        Non equivalenti: differiscono sui mintermini{' '}
                        {analysis.diffs.slice(0, 8).join(', ')}
                        {analysis.diffs.length > 8 ? '…' : ''}
                      </span>
                    )}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div class="scroll-x">
            <table class="tt mono">
              <thead>
                <tr>
                  <th>#</th>
                  {analysis.vars.map((v) => (
                    <th key={v}>{v}</th>
                  ))}
                  <th>f</th>
                  {analysis.values2 && <th>g</th>}
                </tr>
              </thead>
              <tbody>
                {analysis.values1.map((val, row) => {
                  const diff = analysis.values2 ? analysis.values2[row] !== val : false;
                  return (
                    <tr key={row} class={diff ? 'cell-ko' : undefined}>
                      <td class="muted">{row}</td>
                      {analysis.vars.map((v, k) => (
                        <td key={v}>{(row >> (analysis.vars.length - 1 - k)) & 1}</td>
                      ))}
                      <td>
                        <strong>{val}</strong>
                      </td>
                      {analysis.values2 && <td>{analysis.values2[row]}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
