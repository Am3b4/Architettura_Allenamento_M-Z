import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { generateSpotError, SPOT_CATEGORIES, type SpotCategory } from '../../engine/spot-error';
import { newSeed } from '../../generators';
import { Md } from '../components/Md';
import { TheoryDrawer } from '../components/TheoryDrawer';
import { href } from '../router';
import { topicLabel } from '../topics-ui';

export function SpotError() {
  const [category, setCategory] = useState<SpotCategory | 'all'>('all');
  const [seed, setSeed] = useState<number>(() => newSeed());
  const [picked, setPicked] = useState<number | null>(null);
  const [stats, setStats] = useState({ total: 0, right: 0, streak: 0, best: 0 });
  const [theory, setTheory] = useState<string | null>(null);

  const item = useMemo(
    () => generateSpotError(seed, category === 'all' ? undefined : category),
    [seed, category],
  );

  const nextCase = useCallback((nextCat?: SpotCategory | 'all') => {
    if (nextCat !== undefined) setCategory(nextCat);
    setSeed(newSeed());
    setPicked(null);
  }, []);

  const choose = useCallback(
    (idx: number) => {
      if (picked !== null) return;
      setPicked(idx);
      const ok = idx === item.buggyStepIndex;
      setStats((s) => {
        const streak = ok ? s.streak + 1 : 0;
        return {
          total: s.total + 1,
          right: s.right + (ok ? 1 : 0),
          streak,
          best: Math.max(s.best, streak),
        };
      });
    },
    [picked, item.buggyStepIndex],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (picked === null && /^[1-6]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < item.steps.length) {
          e.preventDefault();
          choose(idx);
        }
      } else if (picked !== null && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        nextCase();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picked, item.steps.length, choose, nextCase]);

  const answered = picked !== null;
  const isRight = picked === item.buggyStepIndex;
  const acc = stats.total > 0 ? Math.round((stats.right / stats.total) * 100) : 0;

  return (
    <>
      <p>
        <a href={href('allenamento')}>← Allenamento</a>
      </p>
      <h1>Trova l’errore</h1>
      <p class="lead">
        Ogni svolgimento contiene <strong>un solo errore tipico d’esame</strong>. Individua il
        passaggio sbagliato cliccandolo (oppure premi i tasti <kbd>1</kbd>–
        <kbd>{item.steps.length}</kbd>).
      </p>

      <div class="toolbar spot-filters" role="group" aria-label="Filtra per argomento">
        <button
          type="button"
          class={`btn small${category === 'all' ? ' primary' : ''}`}
          aria-pressed={category === 'all'}
          onClick={() => nextCase('all')}
        >
          Tutte
        </button>
        {SPOT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            class={`btn small${category === c.id ? ' primary' : ''}`}
            aria-pressed={category === c.id}
            onClick={() => nextCase(c.id)}
          >
            {c.exam} · {c.label}
          </button>
        ))}
      </div>

      <p class="spot-stats small muted" aria-live="polite">
        Casi svolti: <strong>{stats.total}</strong> · Precisione: <strong>{acc}%</strong> · Serie:{' '}
        <strong>{stats.streak}</strong> (record: {stats.best})
      </p>

      <article class="exercise spot-card">
        <header class="exercise-head">
          <h2>{item.title}</h2>
          <p class="meta">
            <span class="badge">{item.examBadge}</span> {topicLabel(item.theoryTopic)}
          </p>
        </header>

        <Md src={item.statement} class="statement" />

        <div class="spot-steps" role="group" aria-label="Passaggi dello svolgimento">
          {item.steps.map((st, idx) => {
            let cls = 'spot-step';
            let tag = '';
            if (answered) {
              if (idx === item.buggyStepIndex) {
                cls += ' spot-step-bug';
                tag = 'Errore qui';
              } else if (idx === picked) {
                cls += ' spot-step-wrong-pick';
                tag = 'Passaggio corretto';
              }
            }
            return (
              <button
                key={idx}
                type="button"
                class={cls}
                disabled={answered}
                aria-pressed={picked === idx}
                onClick={() => choose(idx)}
              >
                <span class="spot-step-num mono">{idx + 1}</span>
                <span class="spot-step-body">
                  <strong>{st.label}</strong>
                  <span class="mono">{st.content}</span>
                </span>
                {tag && <span class="badge">{tag}</span>}
              </button>
            );
          })}
        </div>

        {answered && (
          <section class={`feedback ${isRight ? 'ok' : 'ko'}`} role="status">
            <p class="score">
              {isRight
                ? '✓ Esatto! Hai individuato l’errore: '
                : '✗ Non era questo passaggio. Errore reale: '}
              <strong>{item.errorTitle}</strong>
            </p>
            <p>{item.explanation}</p>
            <p>
              <strong>Correzione:</strong> <span class="mono">{item.correction}</span>
            </p>
            <p class="toolbar">
              <button type="button" class="btn primary" onClick={() => nextCase()}>
                Prossimo caso (n) →
              </button>
              <button type="button" class="btn" onClick={() => setTheory(item.theoryTopic)}>
                Teoria: {topicLabel(item.theoryTopic)}
              </button>
            </p>
          </section>
        )}
      </article>

      <TheoryDrawer topicId={theory} related={[item.theoryTopic]} onClose={() => setTheory(null)} />
    </>
  );
}
